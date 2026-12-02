import "server-only";
import { connectDB } from "@/server/db/mongodb";
import { AuditLog } from "@/server/models/AuditLog";
import {
  GovernmentFeeSchedule, InternationalPackageModel, PricedServiceModel, PricingRevision, PricingSettings, ProfessionalFeeRule, Quotation,
} from "@/server/models/Pricing";
import type { QuoteRepository } from "./quote-service";
import type { AdminRepository, Entity, Revision } from "./admin-service";

export const mongoQuoteRepository: QuoteRepository = {
  async save(q) { await connectDB(); await Quotation.create(q); },
  async audit(e) { await connectDB(); await AuditLog.create({ actor: "public", ...e }); },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const MODEL: Record<Entity, { m: any; k: string }> = {
  fee: { m: GovernmentFeeSchedule, k: "key" },
  professional: { m: ProfessionalFeeRule, k: "key" },
  settings: { m: PricingSettings, k: "key" },
  service: { m: PricedServiceModel, k: "slug" },
  international: { m: InternationalPackageModel, k: "key" },
};
const toRev = (d: Record<string, unknown>): Revision => ({ ...(d as unknown as Revision), id: String(d._id) });

export const mongoAdminRepository: AdminRepository = {
  async get(entity, key) { await connectDB(); const { m, k } = MODEL[entity]; return (await m.findOne({ [k]: key }).lean()) ?? null; },
  async createRevision(r) { await connectDB(); const d = await PricingRevision.create(r); return toRev(d.toObject()); },
  async getRevision(id) { await connectDB(); const d = await PricingRevision.findById(id).lean(); return d ? toRev(d as Record<string, unknown>) : null; },
  async decide(id, status, by) { await connectDB(); await PricingRevision.updateOne({ _id: id }, { status, approvedBy: by, decidedAt: new Date() }); },
  async apply(entity, key, after) {
    await connectDB(); const { m, k } = MODEL[entity];
    await m.updateOne({ [k]: key }, { $set: { ...after, [k]: key }, $inc: entity === "fee" || entity === "professional" ? { version: 1 } : {} }, { upsert: entity === "service" || entity === "fee" });
  },
  async audit(e) { await connectDB(); await AuditLog.create(e); },
};
