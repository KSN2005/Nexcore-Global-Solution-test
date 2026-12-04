/** Shared pricing types. All money is integer paise (₹1 = 100). */

export type FeeStatus = "verified" | "pending" | "needs_review" | "unknown";
export type ApplicantType = "individual" | "business" | "ngo";
export type Category = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";

export type Inputs = Record<string, string | number | boolean | undefined>;

/** How a government fee component is calculated. */
export type FeeRule =
  | { type: "zero" }
  | { type: "fixed"; amount: number }
  | { type: "unknown" }
  /** amount per unit; rate chosen by an input (e.g. applicant category × filing mode). */
  | { type: "perUnit"; unitField: string; unitLabel: string; rates: { when: Record<string, string>; amount: number }[] }
  /** amount chosen by the value of a numeric input; `amount: null` = not verified for that band. */
  | { type: "slab"; field: string; slabs: { upTo: number | null; amount: number | null; status?: FeeStatus }[] }
  /** amount per year chosen by inputs, × years. */
  | { type: "matrix"; yearsField?: string; unitLabel?: string; rows: { when: Record<string, string>; amount: number | null; status?: FeeStatus }[] }
  /** per-state amounts, maintained by an administrator. Missing state = unknown. */
  | { type: "stateTable"; field: string; table: Record<string, number> }
  /** choice between outcomes, e.g. on time / late. */
  | { type: "choice"; field: string; options: Record<string, number | null> }
  /** additional fee for delay: per day, or a multiple of the normal fee. */
  | { type: "lateFee"; daysField: string; perDay: number };

export type FeeComponent = {
  key: string;
  label: string;
  authority: string;
  portalKey: string;
  rule: FeeRule;
  status: FeeStatus;
  /** Official page or notification the amount was read from. */
  evidenceUrl?: string;
  /** Rule / schedule / notification reference. */
  reference?: string;
  effectiveFrom?: string;
  /** ISO date the amount was last checked against the official source. */
  lastVerified?: string;
  reviewIntervalDays?: number;
  notes?: string;
  /** Additional fees for delay. Shown separately; never called a filing fee. */
  isAdditionalFee?: boolean;
  /** Only included when this input condition holds, e.g. { daysLate: ">0" }. */
  includeWhen?: { field: string; is: "truthy" | "positive" | string };
};

export type ThirdPartyCharge = {
  key: string;
  label: string;
  /** null = quoted separately (amount depends on the provider). */
  amount: number | null;
  perField?: string;
  optional?: boolean;
  note?: string;
};

export type FieldDef =
  | { name: string; label: string; kind: "select"; options: { value: string; label: string }[]; default?: string; help?: string; required?: boolean }
  | { name: string; label: string; kind: "number"; min?: number; max?: number; step?: number; default?: number; unit?: string; help?: string; required?: boolean }
  | { name: string; label: string; kind: "toggle"; default?: boolean; help?: string };

export type PricingModel = "standard" | "custom_quote" | "package" | "third_party";

export type PricedService = {
  slug: string;
  name: string;
  category: Category;
  authority: string;
  portalKey: string;
  billing: "one-time" | "recurring";
  period?: string;
  applicants: ApplicantType[];
  stateSpecific: boolean;
  pricing: PricingModel;
  /** Nothing is filed with a government authority in this service. */
  noGovernmentFiling?: boolean;
  professionalFeeKey?: string;
  fees: string[];
  thirdParty?: ThirdPartyCharge[];
  fields?: FieldDef[];
  summary: string;
  scope?: string[];
  excludes?: string[];
  documents?: string[];
  timeline?: string;
  keywords?: string[];
  priceApproved?: boolean;
  approvedBy?: string;
  approvedAt?: string;
};

export type ProfessionalFeeRule = {
  key: string;
  label: string;
  amount: number;
  scope: string[];
  approvedBy?: string;
  approvedAt?: string;
};

export type TaxSettings = {
  /** GST on NexCore's professional fee, percent. */
  professionalFeeGstRate: number;
  /** How reimbursed government fees are taxed. "review" = not taxed in estimates, flagged for a tax professional. */
  governmentFeeTreatment: "review" | "pure_agent" | "taxable";
  thirdPartyTreatment: "review" | "pure_agent" | "taxable";
  reviewedBy?: string;
  reviewedOn?: string;
};

export type LineKind = "government" | "professional" | "third_party" | "tax";
export type Line = {
  kind: LineKind;
  key: string;
  label: string;
  /** null = not known; never treated as zero. */
  amount: number | null;
  status?: FeeStatus;
  detail?: string;
  evidenceUrl?: string;
  lastVerified?: string;
  isAdditionalFee?: boolean;
};

export type QuoteStatus = "verified" | "estimated" | "incomplete" | "custom_quote";

export type Breakdown = {
  service: string;
  currency: "INR";
  lines: Line[];
  totals: {
    government: number | null;
    governmentKnown: number;
    professional: number | null;
    thirdParty: number;
    thirdPartyUnpriced: number;
    tax: number;
    /** Sum of known lines only; null when any fee is unknown or professional fee is unset. */
    total: number | null;
    /** Present only when every component is verified/priced and complete. */
    completeTotal: number | null;
  };
  status: QuoteStatus;
  assumptions: string[];
  warnings: string[];
  missing: string[];
};
