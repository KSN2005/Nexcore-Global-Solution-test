import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/server/db/mongodb";
import { AuditLog } from "@/server/models/AuditLog";
import {
  GovernmentFeeSchedule, InternationalPackageModel, PricedServiceModel, PricingRevision, PricingSettings, ProfessionalFeeRule, Quotation,
} from "@/server/models/Pricing";
import type { QuoteRecord, QuoteRepository } from "./quote-service";
import type { AdminRepository, Entity, Revision } from "./admin-service";

function isStandaloneTxErr(err: unknown) {
  const e = err as { code?: number; message?: string };
  return e?.code === 20 || e?.code === 263 || e?.code === 303 || /Transaction numbers are only allowed on a replica set|does not support retryable writes/i.test(e?.message ?? "");
}

export const mongoQuoteRepository: QuoteRepository = {
  async save(q) { await connectDB(); await Quotation.create(q); },
  async audit(e) { await connectDB(); await AuditLog.create({ actor: "public", ...e }); },
  async remove(reference) { await connectDB(); await Quotation.deleteOne({ reference }); },
  async findByIdempotencyKey(key) {
    await connectDB();
    const doc = await Quotation.findOne({ idempotencyKey: key }).lean();
    return doc ? (doc as unknown as QuoteRecord) : null;
  },
  async saveWithAudit(q, audit) {
    await connectDB();
    try {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          await Quotation.create([q], { session });
          await AuditLog.create([{ actor: "public", ...audit }], { session });
        });
        return { quote: q, deduplicated: false };
      } finally {
        await session.endSession();
      }
    } catch (err) {
      if ((err as { code?: number })?.code === 11000 && q.idempotencyKey) {
        const existing = await Quotation.findOne({ idempotencyKey: q.idempotencyKey }).lean();
        if (existing) return { quote: existing as unknown as QuoteRecord, deduplicated: true };
      }
      if (!isStandaloneTxErr(err)) throw err;
      try {
        await Quotation.create(q);
        try {
          await AuditLog.create({ actor: "public", ...audit });
          return { quote: q, deduplicated: false };
        } catch (auditErr) {
          await Quotation.deleteOne({ reference: q.reference }).catch(() => {});
          throw auditErr;
        }
      } catch (fbErr) {
        if ((fbErr as { code?: number })?.code === 11000 && q.idempotencyKey) {
          const existing = await Quotation.findOne({ idempotencyKey: q.idempotencyKey }).lean();
          if (existing) return { quote: existing as unknown as QuoteRecord, deduplicated: true };
        }
        throw fbErr;
      }
    }
  },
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
