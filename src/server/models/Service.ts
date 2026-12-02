import mongoose, { type InferSchemaType, type Model } from "mongoose";
const { Schema, model, models } = mongoose;

const FaqSchema = new Schema({ q: { type: String, required: true }, a: { type: String, required: true } }, { _id: false });

const ServiceCategorySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, match: /^[a-z0-9-]+$/ },
    name: { type: String, required: true },
    short: { type: String, required: true },
    summary: { type: String, default: "" },
    order: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const ServiceSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, match: /^[a-z0-9-]+$/ },
    division: { type: String, required: true, index: true },
    name: { type: String, required: true, maxlength: 160 },
    summary: { type: String, default: "" },
    documents: { type: [String], default: [] },
    documentsAreDefault: { type: Boolean, default: false },
    process: { type: [String], default: [] },
    faqs: { type: [FaqSchema], default: [] },
    popular: { type: Boolean, default: false, index: true },
    regulated: { type: Boolean, default: false },
    keywords: { type: [String], default: [] },
    // Pricing is admin-managed (Phase 2). "quote" until a PricingRule exists.
    pricingMode: { type: String, enum: ["quote", "fixed"], default: "quote" },
    published: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0 },
    seo: { title: String, description: String },
  },
  { timestamps: true },
);
ServiceSchema.index({ name: "text", summary: "text", keywords: "text" });
ServiceSchema.index({ division: 1, order: 1 });

export type ServiceCategoryDoc = InferSchemaType<typeof ServiceCategorySchema>;
export type ServiceDoc = InferSchemaType<typeof ServiceSchema>;
export const ServiceCategory: Model<ServiceCategoryDoc> =
  models.ServiceCategory || model<ServiceCategoryDoc>("ServiceCategory", ServiceCategorySchema);
export const Service: Model<ServiceDoc> = models.Service || model<ServiceDoc>("Service", ServiceSchema);
