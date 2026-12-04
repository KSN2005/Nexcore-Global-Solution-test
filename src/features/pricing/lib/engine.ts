/**
 * Pricing engine. Pure: no I/O, no clock unless passed in. Used by the browser for
 * instant totals and by the server for every payable amount (quotes, orders,
 * invoices). Money is integer paise. An unknown amount is `null`, never 0.
 */
import type {
  Breakdown, FeeComponent, FeeRule, FeeStatus, FieldDef, Inputs, Line, PricedService,
  ProfessionalFeeRule, QuoteStatus, TaxSettings,
} from "./types";

export const DEFAULT_REVIEW_DAYS = 90;

export type EngineData = {
  fees: Record<string, FeeComponent>;
  professional: Record<string, ProfessionalFeeRule>;
  tax: TaxSettings;
};

const num = (v: unknown): number | null => {
  if (v === undefined || v === null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};
const plural = (n: number, w: string) => n === 1 ? w : /(s|x|ch|sh)$/.test(w) ? w + "es" : w + "s";
const matches = (when: Record<string, string>, inputs: Inputs) =>
  Object.entries(when).every(([k, v]) => String(inputs[k] ?? "") === v);

export function rupees(paise: number) { return paise / 100; }
export function paise(rupeeAmount: number) { return Math.round(rupeeAmount * 100); }

/** A verified fee that has not been re-checked within its review window is treated as under review. */
export function effectiveStatus(c: FeeComponent, now: Date): { status: FeeStatus; stale: boolean } {
  if (c.status !== "verified") return { status: c.status, stale: false };
  if (!c.lastVerified) return { status: "needs_review", stale: true };
  const age = (now.getTime() - new Date(c.lastVerified + "T00:00:00Z").getTime()) / 86_400_000;
  return age > (c.reviewIntervalDays ?? DEFAULT_REVIEW_DAYS) ? { status: "needs_review", stale: true } : { status: "verified", stale: false };
}

type RuleResult = { amount: number | null; detail?: string; missing?: string; status?: FeeStatus };

export function evaluateRule(rule: FeeRule, inputs: Inputs, fieldLabel: (f: string) => string): RuleResult {
  switch (rule.type) {
    case "zero": return { amount: 0 };
    case "fixed": return { amount: rule.amount };
    case "unknown": return { amount: null, status: "unknown" };
    case "perUnit": {
      const units = num(inputs[rule.unitField]);
      if (units === null || units < 1) return { amount: null, missing: fieldLabel(rule.unitField) };
      const rate = rule.rates.find((r) => matches(r.when, inputs));
      if (!rate) {
        const need = Object.keys(rule.rates[0]?.when ?? {}).find((k) => inputs[k] === undefined || inputs[k] === "");
        return { amount: null, missing: need ? fieldLabel(need) : "applicant details" };
      }
      const u = Math.floor(units);
      return { amount: rate.amount * u, detail: `${u} ${plural(u, rule.unitLabel)} × ₹${(rate.amount / 100).toLocaleString("en-IN")}` };
    }
    case "slab": {
      const v = num(inputs[rule.field]);
      if (v === null) return { amount: null, missing: fieldLabel(rule.field) };
      const s = rule.slabs.find((x) => x.upTo === null || v <= x.upTo);
      if (!s || s.amount === null) return { amount: null, status: "unknown", detail: "No verified fee for this band" };
      return { amount: s.amount, status: s.status };
    }
    case "matrix": {
      const row = rule.rows.find((r) => matches(r.when, inputs));
      if (!row) {
        const need = Object.keys(rule.rows[0]?.when ?? {}).find((k) => inputs[k] === undefined || inputs[k] === "");
        return { amount: null, missing: need ? fieldLabel(need) : "service details" };
      }
      if (row.amount === null) return { amount: null, status: "unknown" };
      const years = rule.yearsField ? Math.max(1, Math.floor(num(inputs[rule.yearsField]) ?? 1)) : 1;
      return { amount: row.amount * years, status: row.status, detail: years > 1 ? `${years} ${plural(years, rule.unitLabel ?? "year")} × ₹${(row.amount / 100).toLocaleString("en-IN")}` : undefined };
    }
    case "stateTable": {
      const st = inputs[rule.field];
      if (!st) return { amount: null, missing: fieldLabel(rule.field) };
      const a = rule.table[String(st)];
      return a === undefined ? { amount: null, status: "unknown", detail: `No verified rate on file for ${st}` } : { amount: a };
    }
    case "choice": {
      const k = inputs[rule.field];
      if (k === undefined || k === "") return { amount: null, missing: fieldLabel(rule.field) };
      const a = rule.options[String(k)];
      return a === undefined || a === null ? { amount: null, status: "unknown" } : { amount: a };
    }
    case "lateFee": {
      const d = num(inputs[rule.daysField]);
      if (d === null) return { amount: null, missing: fieldLabel(rule.daysField) };
      const days = Math.max(0, Math.floor(d));
      return { amount: rule.perDay * days, detail: `${days} ${plural(days, "day")} × ₹${(rule.perDay / 100).toLocaleString("en-IN")}` };
    }
  }
}

function included(c: FeeComponent, inputs: Inputs) {
  if (!c.includeWhen) return true;
  const v = inputs[c.includeWhen.field];
  if (c.includeWhen.is === "truthy") return Boolean(v) && v !== "false" && v !== "no";
  if (c.includeWhen.is === "positive") return (num(v) ?? 0) > 0;
  return String(v ?? "") === c.includeWhen.is;
}

/** Fill in defaults from the service's field definitions. */
export function withDefaults(fields: FieldDef[] | undefined, inputs: Inputs): Inputs {
  const out: Inputs = {};
  for (const f of fields ?? []) if ("default" in f && f.default !== undefined) out[f.name] = f.default;
  for (const [k, v] of Object.entries(inputs)) if (v !== undefined && v !== "") out[k] = v;
  return out;
}

export function describeInputs(fields: FieldDef[] | undefined, inputs: Inputs): string[] {
  const out: string[] = [];
  for (const f of fields ?? []) {
    const v = inputs[f.name];
    if (v === undefined || v === "") continue;
    if (f.kind === "select") out.push(`${f.label}: ${f.options.find((o) => o.value === String(v))?.label ?? v}`);
    else if (f.kind === "number") out.push(`${f.label}: ${f.unit === "₹" ? "₹" + Number(v).toLocaleString("en-IN") : Number(v).toLocaleString("en-IN") + (f.unit ? " " + f.unit : "")}`);
    else out.push(`${f.label}: ${v ? "Yes" : "No"}`);
  }
  return out;
}

export function calculate(service: PricedService, rawInputs: Inputs, data: EngineData, now: Date = new Date()): Breakdown {
  const inputs = withDefaults(service.fields, rawInputs);
  const label = (n: string) => service.fields?.find((f) => f.name === n)?.label ?? n;
  const lines: Line[] = [];
  const warnings: string[] = [];
  const missing: string[] = [];
  let anyUnknown = false, anySoft = false;

  // 1. Government fees
  if (service.noGovernmentFiling) lines.push({ kind: "government", key: "none", label: "No government filing in this service", amount: 0 });
  for (const key of service.fees) {
    const c = data.fees[key];
    if (!c) { anyUnknown = true; lines.push({ kind: "government", key, label: key, amount: null, status: "unknown" }); continue; }
    if (!included(c, inputs)) continue;
    const eff = effectiveStatus(c, now);
    const r = evaluateRule(c.rule, inputs, label);
    let status: FeeStatus = r.status ?? eff.status;
    if (r.status === "verified" || r.status === undefined) status = eff.status;
    if (r.missing) { missing.push(r.missing); anySoft = true; }
    if (r.amount === null && !r.missing) { status = "unknown"; }
    if (status === "unknown") anyUnknown = true;
    if (status === "pending" || status === "needs_review") anySoft = true;
    if (eff.stale) warnings.push(`${c.label}: the official source is due for re-verification.`);
    lines.push({
      kind: "government", key: c.key, label: c.isAdditionalFee ? `${c.label} (additional fee for delay)` : c.label,
      amount: r.amount, status, detail: r.detail, evidenceUrl: c.evidenceUrl, lastVerified: c.lastVerified, isAdditionalFee: c.isAdditionalFee,
    });
  }

  // 2. Professional fee
  let professional: number | null = null;
  if (service.pricing === "standard" || service.pricing === "third_party") {
    const rule = data.professional[service.professionalFeeKey ?? "in-standard"];
    professional = rule ? rule.amount : null;
    lines.push({ kind: "professional", key: rule?.key ?? "professional", label: "NexCore professional fee", amount: professional, detail: rule ? "One fee for the defined scope below" : "Not configured" });
  } else {
    lines.push({ kind: "professional", key: "custom", label: "NexCore professional fee", amount: null,
      detail: service.pricing === "package" ? "Set by the package schedule; quoted to your volume" : "Custom quote after reviewing your case" });
  }

  // 3. Third-party charges
  let thirdParty = 0, thirdPartyUnpriced = 0;
  for (const t of service.thirdParty ?? []) {
    if (t.optional && !inputs[`tp_${t.key}`]) continue;
    const qty = t.perField ? Math.max(0, Math.floor(num(inputs[t.perField]) ?? 0)) : 1;
    if (qty === 0) continue;
    const amount = t.amount === null ? null : t.amount * qty;
    if (amount === null) thirdPartyUnpriced++; else thirdParty += amount;
    lines.push({ kind: "third_party", key: t.key, label: qty > 1 ? `${t.label} × ${qty}` : t.label, amount, detail: t.note ?? (amount === null ? "Quoted separately by the provider" : undefined) });
  }

  // 4. Taxes
  const governmentKnown = lines.filter((l) => l.kind === "government" && l.amount !== null).reduce((s, l) => s + (l.amount as number), 0);
  let tax = 0;
  if (professional !== null && data.tax.professionalFeeGstRate > 0) {
    const t = Math.round((professional * data.tax.professionalFeeGstRate) / 100);
    tax += t;
    lines.push({ kind: "tax", key: "gst-professional", label: `GST on professional fee (${data.tax.professionalFeeGstRate}%)`, amount: t });
  }
  if (data.tax.governmentFeeTreatment === "taxable" && governmentKnown > 0) {
    const t = Math.round((governmentKnown * data.tax.professionalFeeGstRate) / 100);
    tax += t;
    lines.push({ kind: "tax", key: "gst-government", label: `GST on reimbursed government fees (${data.tax.professionalFeeGstRate}%)`, amount: t });
  } else if (data.tax.governmentFeeTreatment === "review" && governmentKnown > 0) {
    warnings.push("GST treatment of reimbursed government fees is awaiting review by a qualified tax professional; no GST is added to them in this estimate.");
  }
  if (data.tax.thirdPartyTreatment === "taxable" && thirdParty > 0) {
    const t = Math.round((thirdParty * data.tax.professionalFeeGstRate) / 100);
    tax += t;
    lines.push({ kind: "tax", key: "gst-third-party", label: "GST on third-party charges", amount: t });
  }

  // 5. Status
  let status: QuoteStatus = "verified";
  if (professional === null) status = "custom_quote";
  else if (anyUnknown) status = "incomplete";
  else if (anySoft || missing.length) status = "estimated";
  if (thirdPartyUnpriced) { warnings.push("Some third-party charges are quoted separately and are not in this total."); if (status === "verified") status = "estimated"; }
  if (anyUnknown) warnings.push("Government fee subject to official verification. The total below does not include it.");
  if (lines.some((l) => l.isAdditionalFee && (l.amount ?? 0) > 0)) warnings.push("Additional fees for late filing are charged by the authority. Penalties, interest and tax dues are not included.");

  const govUnknown = lines.some((l) => l.kind === "government" && l.amount === null);
  const completeTotal =
    status === "verified" && !govUnknown && professional !== null && thirdPartyUnpriced === 0
      ? governmentKnown + professional + thirdParty + tax
      : null;
  const total =
    govUnknown || professional === null || thirdPartyUnpriced > 0
      ? null
      : governmentKnown + professional + thirdParty + tax;
  return {
    service: service.slug, currency: "INR", lines,
    totals: {
      government: govUnknown ? null : governmentKnown,
      governmentKnown, professional, thirdParty, thirdPartyUnpriced, tax,
      total,
      completeTotal,
    },
    status,
    assumptions: describeInputs(service.fields, inputs),
    warnings, missing: [...new Set(missing)],
  };
}
