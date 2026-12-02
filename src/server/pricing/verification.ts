/**
 * Source verification. Re-reads each fee's official evidence page and compares it
 * with the hash stored at the last check; flags stale fees. It only produces flags
 * for a human. It never changes or publishes a fee.
 */
import { createHash } from "node:crypto";
import { effectiveStatus } from "@/features/pricing/lib/engine";
import type { FeeComponent } from "@/features/pricing/lib/types";

export type VerificationFlag = {
  feeKey: string; checkedAt: Date;
  result: "unchanged" | "changed" | "unreachable" | "stale" | "no_source";
  contentHash?: string; detail?: string;
};
export type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; text: string }>;

/** Normalise page text so cosmetic changes (whitespace, scripts) don't raise flags. */
export function pageHash(html: string) {
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return createHash("sha256").update(text).digest("hex");
}

export async function verifySources(fees: (FeeComponent & { contentHash?: string })[], fetcher: Fetcher, now = new Date()): Promise<VerificationFlag[]> {
  const out: VerificationFlag[] = [];
  for (const f of fees) {
    if (f.status === "unknown" && !f.evidenceUrl) continue;
    if (!f.evidenceUrl) { out.push({ feeKey: f.key, checkedAt: now, result: "no_source", detail: "No official source recorded." }); continue; }
    if (f.status === "verified" && effectiveStatus(f, now).stale) out.push({ feeKey: f.key, checkedAt: now, result: "stale", detail: `Last verified ${f.lastVerified ?? "never"}.` });
    try {
      const r = await fetcher(f.evidenceUrl);
      if (!r.ok) { out.push({ feeKey: f.key, checkedAt: now, result: "unreachable", detail: `HTTP ${r.status}` }); continue; }
      const h = pageHash(r.text);
      out.push({ feeKey: f.key, checkedAt: now, contentHash: h,
        result: f.contentHash && f.contentHash !== h ? "changed" : "unchanged",
        detail: f.contentHash ? undefined : "First check: hash recorded as the baseline." });
    } catch (e) {
      out.push({ feeKey: f.key, checkedAt: now, result: "unreachable", detail: e instanceof Error ? e.message.slice(0, 200) : "fetch failed" });
    }
  }
  return out;
}
