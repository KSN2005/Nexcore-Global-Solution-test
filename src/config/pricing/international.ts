/**
 * International bookkeeping packages (seed). These never include the Indian ₹2,000
 * professional fee. Billing units and included volumes stay unset until an
 * administrator approves them.
 */
export type InternationalPackage = {
  key: string;
  region: "us" | "canada" | "uae";
  name: string;
  startingAmount: number;
  currency: "USD" | "INR";
  /** null until approved in admin settings, e.g. "per hour", "per month", "per transaction". */
  billingUnit: string | null;
  includedTransactions: number | null;
  offersLocalCurrencyQuote?: boolean;
  scope: string[];
  excludes: string[];
  integrations?: string[];
  priceApproved?: boolean;
  approvedBy?: string;
  approvedAt?: string;
};

export const INTEGRATIONS = ["QuickBooks Online", "Xero", "Zoho Books", "Excel / CSV"];

export const INTERNATIONAL_PACKAGES: InternationalPackage[] = [
  { key: "us-bookkeeping", region: "us", name: "US bookkeeping", startingAmount: 10, currency: "USD", billingUnit: null, includedTransactions: null,
    scope: ["Recording transactions", "Bank reconciliation", "Accounts payable and receivable", "Monthly financial reporting"],
    excludes: ["Federal or state tax returns", "Sales tax filings", "Payroll tax filings", "Audit or attestation work"], integrations: INTEGRATIONS },
  { key: "canada-bookkeeping", region: "canada", name: "Canada bookkeeping", startingAmount: 10, currency: "USD", billingUnit: null, includedTransactions: null, offersLocalCurrencyQuote: false,
    scope: ["Recording transactions", "Bank reconciliation", "Accounts payable and receivable", "Monthly financial reporting"],
    excludes: ["GST/HST, PST or QST returns", "Corporate or personal tax returns", "Payroll remittances", "Audit or review engagements"], integrations: INTEGRATIONS },
  { key: "uae-bookkeeping", region: "uae", name: "Bookkeeping", startingAmount: 4000, currency: "INR", billingUnit: null, includedTransactions: null,
    scope: ["Recording transactions", "Bank reconciliation", "Monthly ledgers and trial balance"],
    excludes: ["VAT registration", "VAT return preparation and filing", "UAE Corporate Tax registration and returns", "Audit and other statutory services"], integrations: INTEGRATIONS },
  { key: "uae-bookkeeping-vat", region: "uae", name: "Bookkeeping + VAT support", startingAmount: 6000, currency: "INR", billingUnit: null, includedTransactions: null,
    scope: ["Everything in Bookkeeping", "VAT-ready ledgers: output and input VAT tagged by invoice", "A VAT summary each return period for you or your tax agent", "Answering your tax agent's questions on the books"],
    excludes: ["VAT registration", "VAT return filing on the FTA portal", "UAE Corporate Tax registration and returns", "Audit and other statutory services"], integrations: INTEGRATIONS },
];

export const REGION_PAGES = [
  { slug: "international-bookkeeping", region: null, title: "International bookkeeping", intro: "Bookkeeping for businesses in the United States, Canada and the UAE, run by NexCore's team in India." },
  { slug: "us-bookkeeping", region: "us", title: "Bookkeeping for US businesses", intro: "Bookkeeping in QuickBooks Online, Xero, Zoho Books or spreadsheets, priced in US dollars." },
  { slug: "canada-bookkeeping", region: "canada", title: "Bookkeeping for Canadian businesses", intro: "Bookkeeping for Canadian businesses, priced in US dollars (USD, not CAD)." },
  { slug: "uae-bookkeeping", region: "uae", title: "Bookkeeping for UAE businesses", intro: "Bookkeeping for businesses in Dubai and the rest of the UAE, priced in Indian rupees." },
  { slug: "dubai-vat-accounting", region: "uae-vat", title: "Dubai VAT accounting support", intro: "Bookkeeping that keeps your VAT records ready for each return period, priced in Indian rupees." },
] as const;
