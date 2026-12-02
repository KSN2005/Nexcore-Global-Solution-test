import type { FeeStatus, QuoteStatus } from "./types";

export function inr(paise: number | null | undefined, opts: { zero?: string } = {}) {
  if (paise === null || paise === undefined) return "—";
  if (paise === 0 && opts.zero) return opts.zero;
  const r = paise / 100;
  return "₹" + r.toLocaleString("en-IN", { minimumFractionDigits: r % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

export function money(amount: number, currency: "INR" | "USD") {
  return currency === "USD" ? `US$${amount.toLocaleString("en-US")}` : `₹${amount.toLocaleString("en-IN")}`;
}

export const FEE_STATUS: Record<FeeStatus, { label: string; tone: "ok" | "warn" | "muted" }> = {
  verified: { label: "Verified", tone: "ok" },
  pending: { label: "Pending official verification", tone: "warn" },
  needs_review: { label: "Under review", tone: "warn" },
  unknown: { label: "Subject to official verification", tone: "muted" },
};

export const QUOTE_STATUS: Record<QuoteStatus, { label: string; note: string }> = {
  verified: { label: "Verified total", note: "Every government fee here was checked against its official source." },
  estimated: { label: "Estimated", note: "One or more amounts are pending official verification or need more details from you." },
  incomplete: { label: "Estimated, government fee pending", note: "Government fee subject to official verification. It is not included in this total." },
  custom_quote: { label: "Custom quote", note: "This work is quoted after we review your case." },
};

export function shortDate(iso?: string) {
  if (!iso) return "Not yet verified";
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
