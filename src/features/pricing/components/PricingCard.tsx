import { ExternalLink } from "lucide-react";
import { calculate, type EngineData } from "@/features/pricing/lib/engine";
import { inr, shortDate } from "@/features/pricing/lib/format";
import type { Breakdown, PricedService } from "@/features/pricing/lib/types";
import { portal } from "@/config/pricing/sources";
import { CATEGORIES } from "@/config/pricing/services";

export const TOPIC_BY_CATEGORY: Record<string, string> = {
  A: "Company or LLP registration", B: "ROC compliance", C: "GST", D: "Income tax", E: "Licences and registrations",
  F: "Licences and registrations", G: "Licences and registrations", H: "Accounting and bookkeeping",
};

const VARIABLE = new Set(["perUnit", "slab", "matrix", "stateTable", "choice", "lateFee", "unknown"]);
export function feeType(s: PricedService, data: EngineData): "none" | "fixed" | "variable" {
  if (s.noGovernmentFiling || !s.fees.length) return "none";
  return s.fees.some((k) => !data.fees[k] || VARIABLE.has(data.fees[k].rule.type)) ? "variable" : "fixed";
}

export const STATUS_BADGE: Record<Breakdown["status"], { label: string; tone: "success" | "warning" | "neutral" }> = {
  verified: { label: "Verified", tone: "success" },
  estimated: { label: "Estimated", tone: "warning" },
  incomplete: { label: "Govt fee pending", tone: "warning" },
  custom_quote: { label: "Custom quote", tone: "neutral" },
};

export function governmentSummary(s: PricedService, b: Breakdown) {
  if (s.noGovernmentFiling) return { value: "None", note: "No government filing" };
  const gov = b.lines.filter((l) => l.kind === "government");
  const unknown = gov.filter((l) => l.amount === null);
  if (!unknown.length) return { value: inr(b.totals.governmentKnown), note: gov.length > 1 ? `${gov.length} fees` : undefined };
  if (unknown.length === gov.length) return { value: "Subject to official verification", note: undefined };
  return { value: `${inr(b.totals.governmentKnown)} + more`, note: `${unknown.length} fee${unknown.length > 1 ? "s" : ""} subject to official verification` };
}

function lastVerified(b: Breakdown) {
  const d = b.lines.filter((l) => l.kind === "government" && l.status === "verified" && l.lastVerified).map((l) => l.lastVerified!).sort();
  return d[0];
}

export function PricingCard({ service: s, data }: { service: PricedService; data: EngineData }) {
  const b = calculate(s, {}, data);
  const gs = governmentSummary(s, b);
  const tp = b.lines.filter((l) => l.kind === "third_party");
  const p = portal(s.portalKey);
  const evidence = b.lines.find((l) => l.kind === "government" && l.evidenceUrl)?.evidenceUrl;
  const lv = lastVerified(b);
  const badge = STATUS_BADGE[b.status];
  const ask = `How much does ${s.name.toLowerCase()} cost?`;
  const topic = TOPIC_BY_CATEGORY[s.category];
  const applyHref = `/contact?topic=${encodeURIComponent(topic)}&message=${encodeURIComponent(`I'd like to apply for: ${s.name}.`)}#enquire`;
  const notes = [gs.note, tp.length ? `${tp.map((t) => t.label.replace(/ × \d+$/, "")).join(", ")} quoted separately` : ""].filter(Boolean);
  const dot = { success: "bg-success", warning: "bg-warning", neutral: "bg-muted" }[badge.tone];
  return (
    <article data-card data-slug={s.slug} data-category={s.category} data-dept={s.portalKey} data-state={s.stateSpecific ? "state" : "all"}
      data-billing={s.billing} data-fee={feeType(s, data)} data-applicants={s.applicants.join(" ")}
      data-search={`${s.name} ${s.summary} ${s.authority} ${CATEGORIES[s.category].name}`.toLowerCase()}
      className="group flex flex-col rounded-[6px] border border-sage bg-bone p-5 transition-colors hover:border-olive">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-muted">{CATEGORIES[s.category].short} · {s.billing === "recurring" ? (s.period ?? "Recurring") : "One-time"}</span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink"><span aria-hidden className={`size-2 rounded-full ${dot}`} />{badge.label}</span>
      </div>
      <h3 className="mt-3 text-lg font-bold leading-snug text-olive">{s.name}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-muted">{s.summary}</p>

      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted">{b.status === "verified" ? "Total" : "Estimated total"}</p>
          <p className="num text-3xl font-extrabold tracking-tight text-ink">{b.status === "custom_quote" ? "On quote" : inr(b.totals.total)}</p>
        </div>
        <a href={`/transparent-pricing?service=${s.slug}#calculator`} data-calc-open={s.slug} className="whitespace-nowrap rounded-[4px] px-2 py-1 text-sm font-semibold text-olive hover:bg-sage-pale">Calculate →</a>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-[4px] bg-sage text-xs">
        <Cell k="Government" v={gs.value.startsWith("Subject") ? "To verify" : gs.value === "None" ? "None" : gs.value.replace(" + more", "+")} />
        <Cell k="Our fee" v={b.totals.professional === null ? (s.pricing === "package" ? "Package" : "Quote") : inr(b.totals.professional)} />
        <Cell k="GST" v={b.totals.tax ? inr(b.totals.tax) : "—"} />
      </dl>
      {notes.length > 0 && <p className="mt-2 text-xs text-muted">{notes.join(" · ")}</p>}
      <p className="mt-2 text-xs text-muted">
        {p.url ? <a className="font-medium text-olive hover:underline" href={evidence ?? p.url} target="_blank" rel="noopener noreferrer">{p.authority.split(" (")[0]}<ExternalLink className="ml-0.5 inline size-3" aria-hidden /></a> : p.authority}
        {" · "}{s.noGovernmentFiling ? "No government fee" : lv ? `Verified ${shortDate(lv)}` : "Not yet verified"}
      </p>

      <details className="mb-4 mt-3 text-sm">
        <summary className="cursor-pointer select-none text-sm font-semibold text-ink marker:text-muted">What&apos;s included</summary>
        <div className="mt-2 space-y-3 text-muted">
          {s.scope && <div><p className="font-semibold text-ink">Included</p><ul className="mt-1 list-disc space-y-0.5 pl-5">{s.scope.map((x) => <li key={x}>{x}</li>)}</ul></div>}
          {s.excludes && <div><p className="font-semibold text-ink">Not included</p><ul className="mt-1 list-disc space-y-0.5 pl-5">{s.excludes.map((x) => <li key={x}>{x}</li>)}</ul></div>}
          {s.documents && <div><p className="font-semibold text-ink">Documents</p><ul className="mt-1 list-disc space-y-0.5 pl-5">{s.documents.map((x) => <li key={x}>{x}</li>)}</ul></div>}
          {s.timeline && <div><p className="font-semibold text-ink">Timeline</p><p className="mt-1">{s.timeline}</p></div>}
          {b.assumptions.length > 0 && <p className="text-xs">Card price based on: {b.assumptions.join("; ")}.</p>}
        </div>
      </details>

      <div className="mt-auto flex items-center gap-2 border-t border-sage/70 pt-4">
        <a href={applyHref} className="inline-flex h-9 items-center whitespace-nowrap rounded-[4px] bg-olive px-4 text-sm font-semibold text-parchment hover:bg-moss">Apply now</a>
        <button type="button" data-core-ask={ask} className="inline-flex h-9 items-center whitespace-nowrap rounded-[4px] border border-sage px-3 text-sm font-semibold text-olive hover:border-olive hover:bg-sage-pale">Ask CORE</button>
      </div>
    </article>
  );
}

function Cell({ k, v }: { k: string; v: string }) {
  return <div className="bg-parchment px-2.5 py-2"><dt className="text-muted">{k}</dt><dd className="num mt-0.5 truncate text-sm font-semibold text-ink">{v}</dd></div>;
}
