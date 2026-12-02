/**
 * Hybrid retrieval over the official-source store: exact identifiers (section, form and
 * notification numbers) plus keyword scoring with Hindi/Hinglish synonyms, then a
 * rerank by applicability to the period. Proposed changes are never treated as law.
 */
import { AUTHORITIES, type Passage, type SourceRecord } from "./sources";
import type { Period } from "./nlu";

export type Hit = { source: SourceRecord; passage: Passage; score: number; applicable: boolean; reason?: string };

const SYN: [RegExp, string][] = [
  [/panjikaran|पंजीकरण|रजिस्ट्रेशन|regist/g, " registration registered liable "],
  [/jurmana|जुर्माना|लेट फीस|der se|deri/g, " late fee "],
  [/seema|सीमा|limit|threshold/g, " aggregate turnover exceeds "],
  [/maal|saman|सामान|माल|वस्तु/g, " goods "],
  [/सेवा/g, " services "],
  [/टर्नओवर/g, " turnover "],
  [/जीएसटी/g, " gst "],
];
const STOP = new Set("the a an of to in for and or is be by as on at shall such which this that with from any under said his he".split(" "));
const tokens = (s: string) => (s.toLowerCase().match(/[a-z0-9.\/-]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w));

const allowed = (url: string) => {
  const host = new URL(url).hostname;
  return AUTHORITIES.some((a) => a.enabled && a.domains.includes(host));
};

export function applicable(src: SourceRecord, period: Period, store: SourceRecord[]): { ok: boolean; reason?: string } {
  if (src.docType === "proposed") return { ok: false, reason: "proposed, not law" };
  if (src.effectiveFrom > period.to) return { ok: false, reason: `in force from ${src.effectiveFrom}` };
  if (src.effectiveTo && src.effectiveTo < period.from) return { ok: false, reason: `ended ${src.effectiveTo}` };
  if (src.supersededBy) {
    const by = store.find((s) => s.id === src.supersededBy);
    if (by && by.effectiveFrom <= period.from) return { ok: false, reason: `superseded by ${by.docNumber ?? by.title}` };
  }
  return { ok: true };
}

export function retrieve(query: string, topic: string, period: Period, store: SourceRecord[], k = 8): Hit[] {
  let q = query.toLowerCase();
  for (const [re, add] of SYN) q = q.replace(re, (m) => m + add);
  const qt = tokens(q);
  const ids = [...q.matchAll(/(section|sec\.?|s\.)\s*(\d+)|(\d{1,3}\/20\d\d)|gstr-?\s?(3b|1|9c?|4)/g)].map((m) => (m[2] ? `section ${m[2]}` : m[3] ?? `gstr-${m[4]}`));
  const docs = store.filter((s) => allowed(s.url) && (s.topics.includes(topic) || ids.length));
  const N = docs.reduce((n, d) => n + d.passages.length, 0) || 1;
  const df = new Map<string, number>();
  for (const d of docs) for (const p of d.passages) for (const w of new Set(tokens(p.text))) df.set(w, (df.get(w) ?? 0) + 1);
  const hits: Hit[] = [];
  for (const d of docs) {
    const app = applicable(d, period, store);
    for (const p of d.passages) {
      const pt = tokens(p.text);
      let score = 0;
      for (const w of qt) { const tf = pt.filter((x) => x === w).length; if (tf) score += (tf / (tf + 1.2)) * Math.log(1 + N / (df.get(w) ?? 1)); }
      const hay = `${d.docNumber ?? ""} ${d.title}`.toLowerCase();
      for (const id of ids) if (hay.includes(id.replace("section ", "section ")) || hay.includes(id)) score += 3;
      if (d.topics.includes(topic)) score += 0.5;
      if (!app.ok) score *= 0.2;
      hits.push({ source: d, passage: p, score, applicable: app.ok, reason: app.reason });
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, k);
}
