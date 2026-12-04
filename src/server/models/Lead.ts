import mongoose, { type InferSchemaType, type Model } from "mongoose";
const { Schema, model, models } = mongoose;

export const LEAD_STAGES = ["new", "contacted", "qualified", "proposal_sent", "negotiation", "won", "lost"] as const;
export const LEAD_SOURCES = ["website", "core", "package_builder", "manual"] as const;

const LeadSchema = new Schema(
  {
    organisationId: { type: Schema.Types.ObjectId, ref: "Organisation", index: true, default: null },
    reference: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, trim: true, unique: true, sparse: true },
    requestDigest: { type: String, trim: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254, index: true },
    phone: { type: String, trim: true, maxlength: 32 },
    company: { type: String, trim: true, maxlength: 160 },
    country: { type: String, uppercase: true, minlength: 2, maxlength: 2 },
    topic: { type: String, required: true, maxlength: 80 },
    serviceSlug: { type: String, maxlength: 120 },
    message: { type: String, required: true, minlength: 10, maxlength: 4000 },
    preferredDate: { type: Date },
    preferredSlot: { type: String, enum: ["morning", "afternoon", "evening"] },
    source: { type: String, enum: LEAD_SOURCES, default: "website" },
    stage: { type: String, enum: LEAD_STAGES, default: "new", index: true },
    consent: {
      contact: { type: Boolean, required: true },
      text: { type: String, required: true },
      at: { type: Date, required: true },
    },
    meta: { ipHash: String, userAgent: String },
  },
  { timestamps: true },
);
// A lead must be reachable.
LeadSchema.pre("validate", function () {
  if (!this.email && !this.phone) this.invalidate("email", "Give an email address or a phone number");
});
LeadSchema.index({ createdAt: -1 });

export type LeadDoc = InferSchemaType<typeof LeadSchema>;
export const Lead: Model<LeadDoc> = models.Lead || model<LeadDoc>("Lead", LeadSchema);
