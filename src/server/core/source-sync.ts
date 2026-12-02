/**
 * Official-source sync. Re-fetches each enabled source, detects revised documents at the
 * same URL by content hash, keeps prior versions, retries with backoff, and records the
 * last successful check so answers can disclose stale sources. It never edits passages:
 * a changed document is flagged for re-extraction and human review.
 */
import { createHash } from "node:crypto";
import { AUTHORITIES, type SourceRecord } from "@/features/core/lib/sources";

export type SyncResult = { id: string; url: string; status: "unchanged" | "changed" | "new_baseline" | "unreachable" | "blocked"; hash?: string; attempts: number; checkedAt: string; lastSuccess?: string; detail?: string };
export type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; body: Uint8Array | string }>;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function syncSources(sources: (SourceRecord & { lastSuccess?: string })[], fetcher: Fetcher, opts: { retries?: number; baseDelayMs?: number; now?: () => Date } = {}): Promise<SyncResult[]> {
  const retries = opts.retries ?? 3, base = opts.baseDelayMs ?? 1000, now = opts.now ?? (() => new Date());
  const out: SyncResult[] = [];
  for (const s of sources) {
    const host = new URL(s.url).hostname;
    if (!AUTHORITIES.some((a) => a.enabled && a.domains.includes(host))) { out.push({ id: s.id, url: s.url, status: "blocked", attempts: 0, checkedAt: now().toISOString(), detail: "Authority not enabled" }); continue; }
    let attempt = 0, res: SyncResult | null = null;
    while (attempt < retries && !res) {
      attempt++;
      try {
        const r = await fetcher(s.url);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const hash = createHash("sha256").update(r.body).digest("hex");
        const t = now().toISOString();
        res = { id: s.id, url: s.url, hash, attempts: attempt, checkedAt: t, lastSuccess: t, status: !s.contentHash ? "new_baseline" : s.contentHash === hash ? "unchanged" : "changed",
          detail: s.contentHash && s.contentHash !== hash ? "Document changed at the same URL: previous version kept; re-extract passages and review before use." : undefined };
      } catch (e) {
        if (attempt >= retries) res = { id: s.id, url: s.url, status: "unreachable", attempts: attempt, checkedAt: now().toISOString(), lastSuccess: s.lastSuccess ?? s.lastChecked, detail: (e as Error).message };
        else await sleep(base * 2 ** (attempt - 1));
      }
    }
    out.push(res!);
  }
  return out;
}
