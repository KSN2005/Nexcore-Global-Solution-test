/**
 * Pricing models. Rules are stored as validated JSON (the engine's FeeRule shape),
 * versioned, and never changed without a PricingRevision approved by an administrator.
 * Customer, Order, Invoice, Payment and Document models arrive with the client portal.
 */
import mongoose, { type Model, type Schema, type SchemaDefinition, type SchemaOptions } from "mongoose";
const { Schema: SchemaCtor, model, models } = mongoose;

/** Explicit, simple document types keep type-checking fast; the engine types describe the shapes. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const schema = (def: Record<string, unknown>, opts?: SchemaOptions<any>) => new SchemaCtor<Doc>(def as SchemaDefinition<Doc>, opts as never);

const FEE_STATUS = ["verified", "pending", "needs_review", "unknown"];
const key = { type: String, required: true, unique: true, match: /^[a-z0-9-]+$/ };

const GovernmentPortalSchema = schema(
  { key, authority: { type: String, required: true }, ministry: String, url: { type: String, default: "" } },
  { timestamps: true },
);

const GovernmentFeeScheduleSchema = schema(
  {
    key,
    label: { type: String, required: true },
    authority: { type: String, required: true },
    portalKey: { type: String, required: true, index: true },
    rule: { type: SchemaCtor.Types.Mixed, required: true },
    status: { type: String, enum: FEE_STATUS, required: true, index: true },
    evidenceUrl: String,
    reference: String,
    effectiveFrom: String,
    lastVerified: String,
    reviewIntervalDays: { type: Number, default: 90 },
    notes: String,
    isAdditionalFee: { type: Boolean, default: false },
    includeWhen: { type: SchemaCtor.Types.Mixed, default: undefined },
    contentHash: String,
    version: { type: Number, default: 1 },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
GovernmentFeeScheduleSchema.index({ status: 1, lastVerified: 1 });

const ProfessionalFeeRuleSchema = schema(
  { key, label: String, amount: { type: Number, required: true, min: 0 }, scope: [String], version: { type: Number, default: 1 }, approvedBy: String, approvedAt: String },
  { timestamps: true },
);

const PricingSettingsSchema = schema(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    professionalFeeGstRate: { type: Number, required: true, min: 0, max: 28 },
    governmentFeeTreatment: { type: String, enum: ["review", "pure_agent", "taxable"], default: "review" },
    thirdPartyTreatment: { type: String, enum: ["review", "pure_agent", "taxable"], default: "review" },
    reviewedBy: String,
    reviewedOn: String,
  },
  { timestamps: true },
);

const PricedServiceSchema = schema(
  {
    slug: key,
    name: { type: String, required: true },
    category: { type: String, enum: ["A", "B", "C", "D", "E", "F", "G", "H"], required: true, index: true },
    authority: String,
    portalKey: String,
    billing: { type: String, enum: ["one-time", "recurring"], default: "one-time" },
    period: String,
    applicants: [String],
    stateSpecific: Boolean,
    pricing: { type: String, enum: ["standard", "custom_quote", "package", "third_party"], default: "standard" },
    noGovernmentFiling: Boolean,
    professionalFeeKey: String,
    fees: [String],
    thirdParty: { type: SchemaCtor.Types.Mixed, default: [] },
    fields: { type: SchemaCtor.Types.Mixed, default: [] },
    summary: String,
    scope: [String],
    excludes: [String],
    documents: [String],
    timeline: String,
    published: { type: Boolean, default: true },
    priceApproved: { type: Boolean, default: false },
    approvedBy: String,
    approvedAt: String,
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const InternationalPackageSchema = schema(
  {
    key,
    region: { type: String, enum: ["us", "canada", "uae"], required: true },
    name: String,
    startingAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ["USD", "INR"], required: true },
    billingUnit: { type: String, default: null },
    includedTransactions: { type: Number, default: null },
    offersLocalCurrencyQuote: Boolean,
    scope: [String],
    excludes: [String],
    integrations: [String],
    priceApproved: { type: Boolean, default: false },
    approvedBy: String,
    approvedAt: String,
  },
  { timestamps: true },
);

const PricingVerificationSchema = schema(
  {
    feeKey: { type: String, required: true, index: true },
    checkedAt: { type: Date, required: true },
    result: { type: String, enum: ["unchanged", "changed", "unreachable", "stale", "no_source"], required: true },
    contentHash: String,
    detail: String,
    reviewStatus: { type: String, enum: ["open", "dismissed", "revision_created"], default: "open", index: true },
    reviewedBy: String,
  },
  { timestamps: true },
);

const PricingRevisionSchema = schema(
  {
    entity: { type: String, enum: ["fee", "professional", "settings", "service", "international"], required: true },
    entityKey: { type: String, required: true },
    before: SchemaCtor.Types.Mixed,
    after: { type: SchemaCtor.Types.Mixed, required: true },
    reason: { type: String, required: true },
    evidenceUrl: String,
    proposedBy: { type: String, required: true },
    approvedBy: String,
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending", index: true },
    decidedAt: Date,
  },
  { timestamps: true },
);
PricingRevisionSchema.index({ entityKey: 1, createdAt: -1 });

const LineSchema = schema({ kind: String, key: String, label: String, amount: { type: Number, default: null }, status: String, detail: String, evidenceUrl: String, lastVerified: String, isAdditionalFee: Boolean }, { _id: false });
const QuotationSchema = schema(
  {
    reference: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, trim: true, unique: true, sparse: true },
    requestDigest: { type: String, trim: true },
    serviceSlug: { type: String, required: true, index: true },
    inputs: { type: SchemaCtor.Types.Mixed, default: {} },
    lines: [LineSchema],
    totals: { type: SchemaCtor.Types.Mixed, required: true },
    status: { type: String, enum: ["verified", "estimated", "incomplete", "custom_quote"], required: true },
    approval: { type: String, enum: ["not_required", "needs_review", "approved"], required: true, index: true },
    warnings: [String],
    assumptions: [String],
    contact: { name: String, email: String, phone: String },
    consent: { contact: Boolean, text: String, at: Date },
    validUntil: Date,
  },
  { timestamps: true },
);

const m = (name: string, sch: Schema<Doc>): Model<Doc> => (models[name] as Model<Doc>) || model<Doc>(name, sch);
export const GovernmentPortal = m("GovernmentPortal", GovernmentPortalSchema);
export const GovernmentFeeSchedule = m("GovernmentFeeSchedule", GovernmentFeeScheduleSchema);
export const ProfessionalFeeRule = m("ProfessionalFeeRule", ProfessionalFeeRuleSchema);
export const PricingSettings = m("PricingSettings", PricingSettingsSchema);
export const PricedServiceModel = m("PricedService", PricedServiceSchema);
export const InternationalPackageModel = m("InternationalPackage", InternationalPackageSchema);
export const PricingVerification = m("PricingVerification", PricingVerificationSchema);
export const PricingRevision = m("PricingRevision", PricingRevisionSchema);
export const Quotation = m("Quotation", QuotationSchema);
