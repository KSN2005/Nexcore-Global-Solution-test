/**
 * CORE's pricing answers. Deterministic: it reads the approved catalogue and runs the
 * engine. It never invents or changes a fee; it asks for missing details, cites the
 * source and last-verified date, and hands uncertain cases to a person.
 */
import { calculate, type EngineData } from "./engine";
import { inr, QUOTE_STATUS, shortDate } from "./format";
import type { Breakdown, Inputs, PricedService } from "./types";
import type { InternationalPackage } from "@/config/pricing/international";
import { INDIAN_STATES } from "@/config/pricing/sources";

export type PricingAnswer = {
  kind: "price" | "documents" | "international";
  service?: { slug: string; name: string };
  text: string;
  breakdown?: Breakdown;
  bullets?: string[];
  sources?: { label: string; url: string; lastVerified?: string }[];
  ask?: string[];
  escalate: boolean;
};

const PRICE = /\b(price|pricing|cost|costs|fee|fees|charge|charges|how much|total|quote|quotation|government fee|professional fee)\b/i;
const DOCS = /\b(documents?|papers?|checklist|what (do|should) i (need|submit))\b/i;
const STOP = new Set("the a an for to my i need want how do what is of and in me can you with help get about on our we much does it cost price fee fees total government professional show separately registration register filing file charges charge".split(" "));
const ALIASES: Record<string, string[]> = {
  "private-limited-company": ["private limited", "pvt ltd", "pvt. ltd", "private company"],
  "one-person-company": ["opc", "one person"],
  "llp-registration": ["llp"],
  "section-8-company": ["section 8", "section-8", "ngo company"],
  "trademark-registration": ["trademark", "trade mark", "brand name"],
  "gst-registration": ["gst registration", "gst number", "gstin"],
  "udyam-registration": ["udyam", "msme"],
  "iec-registration": ["iec", "import export code"],
  "fssai-registration": ["fssai", "food licence", "food license"],
  "copyright-registration": ["copyright"],
  "tan-registration": ["tan "],
  "itr-individual": ["itr", "income tax return"],
};

function matchService(text: string, services: PricedService[]): PricedService | undefined {
  const t = " " + text.toLowerCase() + " ";
  for (const [slug, words] of Object.entries(ALIASES)) if (words.some((w) => t.includes(w))) { const s = services.find((x) => x.slug === slug); if (s) return s; }
  const words = (t.match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w));
  let best: PricedService | undefined, score = 0;
  for (const s of services) {
    const name = s.name.toLowerCase();
    const sc = words.filter((w) => name.includes(w)).length;
    if (sc > score) { score = sc; best = s; }
  }
  return score > 0 ? best : undefined;
}

/** Pick obvious values out of the question; everything else is asked for. */
export function extractInputs(text: string, service: PricedService): Inputs {
  const t = text.toLowerCase();
  const out: Inputs = {};
  const names = new Set((service.fields ?? []).map((f) => f.name));
  if (names.has("state")) { const st = INDIAN_STATES.find((s) => t.includes(s.toLowerCase())); if (st) out.state = st; }
  if (names.has("applicantType")) {
    if (/\b(individual|proprietor|startup|start-up|small enterprise|msme|natural person|small entity)\b/.test(t)) out.applicantType = "special";
    else if (/\b(company|llp|firm|partnership|corporate)\b/.test(t)) out.applicantType = "other";
  }
  const cls = t.match(/(\d+)\s*class/); if (cls && names.has("classes")) out.classes = Number(cls[1]);
  const cap = t.match(/(\d+(?:\.\d+)?)\s*(lakh|lac|crore|cr)\b/);
  if (cap) {
    const v = Number(cap[1]) * (cap[2].startsWith("c") ? 1e7 : 1e5);
    for (const f of ["authorisedCapital", "nominalCapital", "contribution"]) if (names.has(f)) out[f] = v;
  }
  if (names.has("licence")) { if (/\bcentral\b/.test(t)) out.licence = "central"; else if (/\bstate licen/.test(t)) out.licence = "state"; else if (/\bbasic|registration\b/.test(t)) out.licence = "registration"; }
  return out;
}

const fieldsToAsk = (service: PricedService, provided: Inputs, missing: string[]) => {
  const ask = new Set(missing);
  for (const f of service.fields ?? []) {
    if (f.kind === "toggle" || provided[f.name] !== undefined) continue;
    if (f.name === "state" || f.name === "applicantType" || f.name === "authorisedCapital" || f.name === "licence") ask.add(f.label);
  }
  return [...ask];
};

export function pricingAnswer(message: string, ctx: { services: PricedService[]; data: EngineData; international: InternationalPackage[] }, now = new Date()): PricingAnswer | null {
  const text = message.trim().slice(0, 2000);
  const t = text.toLowerCase();
  const wantsPrice = PRICE.test(text), wantsDocs = DOCS.test(text);

  if (/\bbookkeep|accounting\b/.test(t) && /\b(us|usa|united states|america|canada|canadian|uae|dubai|emirates)\b/.test(t)) {
    const region = /\b(canada|canadian)\b/.test(t) ? "canada" : /\b(uae|dubai|emirates)\b/.test(t) ? "uae" : "us";
    const pk = ctx.international.filter((p) => p.region === region);
    if (!pk.length) return null;
    return {
      kind: "international", escalate: false,
      text: region === "uae"
        ? "UAE bookkeeping is priced in Indian rupees. The billing period and included transactions are confirmed in your quote."
        : `${region === "canada" ? "Canadian" : "US"} bookkeeping starts at US$${pk[0].startingAmount} (USD${region === "canada" ? ", not CAD" : ""}). The billing unit is confirmed in your quote. The Indian ₹2,000 professional fee does not apply.`,
      bullets: pk.map((p) => `${p.name}: starting at ${p.currency === "USD" ? "US$" + p.startingAmount : "₹" + p.startingAmount.toLocaleString("en-IN")}${p.billingUnit ? " " + p.billingUnit : ""}`),
    };
  }

  if (!wantsPrice && !wantsDocs) return null;
  const service = matchService(text, ctx.services);
  if (!service) return null;

  if (wantsDocs && !wantsPrice) {
    return { kind: "documents", service: { slug: service.slug, name: service.name }, escalate: false,
      text: `Documents usually needed for ${service.name}. We confirm the exact list for your case before filing.`, bullets: service.documents ?? [] };
  }

  const provided = extractInputs(text, service);
  const b = calculate(service, provided, ctx.data, now);
  const gov = b.lines.filter((l) => l.kind === "government");
  const parts: string[] = [];
  parts.push(`${service.name}: ${QUOTE_STATUS[b.status].label.toLowerCase()}.`);
  if (b.status === "custom_quote") parts.push("Our fee for this is quoted after we look at your case; government fees are shown separately.");
  else parts.push(`Government fees and NexCore's ₹2,000 professional fee are listed separately${b.totals.tax ? ", with GST on our fee" : ""}.`);
  if (b.status === "incomplete") parts.push("At least one government fee is subject to official verification, so it is not in the total.");
  const ask = fieldsToAsk(service, provided, b.missing);
  if (ask.length) parts.push(`To make this exact, tell me: ${ask.join(", ")}.`);
  const sources = gov.filter((l) => l.evidenceUrl).map((l) => ({ label: l.label, url: l.evidenceUrl!, lastVerified: l.lastVerified }));
  return {
    kind: "price", service: { slug: service.slug, name: service.name }, breakdown: b, ask, sources,
    escalate: b.status !== "verified",
    text: parts.join(" "),
  };
}

/** Plain-text breakdown lines for chat UIs. */
export function breakdownRows(b: Breakdown): { label: string; value: string; note?: string }[] {
  const rows = b.lines.map((l) => ({
    label: l.label,
    value: l.amount === null ? (l.kind === "government" ? "Subject to official verification" : l.kind === "professional" ? "Custom quote" : "Quoted separately") : inr(l.amount),
    note: l.kind === "government" && l.lastVerified && l.status === "verified" ? `Verified ${shortDate(l.lastVerified)}` : l.status === "pending" ? "Pending official verification" : l.status === "needs_review" ? "Under review" : undefined,
  }));
  rows.push({ label: b.status === "verified" ? "Total" : "Estimated total", value: inr(b.totals.total), note: b.status === "incomplete" ? "Excludes fees pending verification" : undefined });
  return rows;
}
