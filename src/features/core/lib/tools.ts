/** Deterministic finance tools. Money is integer paise; rounding is explicit (half up to the paisa). */
export const toPaise = (rupees: number) => Math.round(rupees * 100);
const halfUpDiv = (num: number, den: number) => Math.floor((num * 2 + den) / (den * 2));

export type GstResult = { base: number; tax: number; total: number; cgst?: number; sgst?: number; igst?: number; rate: number; mode: "inclusive" | "exclusive"; formula: string };

/** amount in rupees; rate in percent (up to 2 decimals). */
export function gstCalc(amount: number, rate: number, mode: "inclusive" | "exclusive", interstate = false): GstResult {
  if (!(amount >= 0) || !(rate >= 0) || rate > 100) throw new Error("invalid input");
  const a = toPaise(amount), r = Math.round(rate * 100); // rate in basis points ×1 (e.g. 1800 = 18%)
  let base: number, tax: number;
  if (mode === "exclusive") { base = a; tax = halfUpDiv(a * r, 10_000); }
  else { base = halfUpDiv(a * 10_000, 10_000 + r); tax = a - base; }
  const total = base + tax;
  const split = interstate ? { igst: tax } : { cgst: Math.floor(tax / 2), sgst: tax - Math.floor(tax / 2) };
  const formula = mode === "exclusive"
    ? `GST = amount × ${rate}% ; total = amount + GST`
    : `taxable value = amount × 100 ÷ (100 + ${rate}) ; GST = amount − taxable value`;
  return { base, tax, total, rate, mode, formula, ...split };
}

export type EmiResult = { emi: number; total: number; interest: number; months: number; formula: string };
export function emiCalc(principal: number, annualRate: number, months: number): EmiResult {
  if (!(principal > 0) || !(annualRate >= 0) || !(months >= 1)) throw new Error("invalid input");
  const p = toPaise(principal), r = annualRate / 1200;
  const emi = r === 0 ? Math.round(p / months) : Math.round((p * r * (1 + r) ** months) / ((1 + r) ** months - 1));
  const total = emi * months;
  return { emi, total, interest: total - p, months, formula: "EMI = P × r × (1+r)^n ÷ ((1+r)^n − 1), r = annual rate ÷ 12 ÷ 100" };
}

export const rs = (paise: number) => "₹" + (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 });

/** Rupee figures written in words in statutes, for claim verification. */
const WORDS: [RegExp, number][] = [
  [/one hundred rupees/, 100], [/two hundred and fifty rupees/, 250], [/one thousand rupees/, 1000], [/two thousand and five hundred rupees/, 2500],
  [/five thousand rupees/, 5000], [/ten lakh rupees/, 1e6], [/twenty lakh rupees/, 2e6], [/forty lakh rupees/, 4e6],
  [/rupees 1\.5 crores/, 1.5e7], [/rupees 5 crores/, 5e7],
];
export function numbersIn(text: string): number[] {
  const out: number[] = [];
  for (const [re, n] of WORDS) if (re.test(text.toLowerCase())) out.push(n);
  return out;
}
