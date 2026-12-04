import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/server/db/mongodb";
import { Lead } from "@/server/models/Lead";
import { AuditLog } from "@/server/models/AuditLog";
import type { LeadRepository } from "@/server/services/lead-service";

function isReplicaSetUnsupported(err: unknown) {
  const e = err as { code?: number; message?: string };
  return e?.code === 20
    || e?.code === 263
    || e?.code === 303
    || /Transaction numbers are only allowed on a replica set|does not support retryable writes/i.test(e?.message ?? "");
}

function isDuplicateKey(err: unknown) {
  return (err as { code?: number })?.code === 11000;
}

export const mongoLeadRepository: LeadRepository = {
  async create(lead) {
    await connectDB();
    const doc = await Lead.create(lead);
    return { id: String(doc._id) };
  },
  async audit(entry) {
    await connectDB();
    await AuditLog.create({ actor: "public", ...entry });
  },
  async remove(id) {
    await connectDB();
    await Lead.deleteOne({ _id: id });
  },
  async findByIdempotencyKey(key) {
    await connectDB();
    const doc = await Lead.findOne({ idempotencyKey: key }).select("reference requestDigest").lean();
    return doc ? { id: String(doc._id), reference: doc.reference, requestDigest: doc.requestDigest ?? undefined } : null;
  },
  async createWithAudit(lead, audit) {
    await connectDB();
    try {
      const session = await mongoose.startSession();
      try {
        let savedId = "";
        await session.withTransaction(async () => {
          const [doc] = await Lead.create([lead], { session });
          savedId = String(doc._id);
          await AuditLog.create([{ actor: "public", ...audit, entityId: savedId }], { session });
        });
        return { id: savedId, reference: lead.reference, requestDigest: lead.requestDigest, deduplicated: false };
      } finally {
        await session.endSession();
      }
    } catch (err) {
      if (isDuplicateKey(err) && lead.idempotencyKey) {
        const existing = await Lead.findOne({ idempotencyKey: lead.idempotencyKey }).select("reference requestDigest").lean();
        if (existing) return { id: String(existing._id), reference: existing.reference, requestDigest: existing.requestDigest ?? undefined, deduplicated: true };
      }
      if (!isReplicaSetUnsupported(err)) throw err;

      // Standalone MongoDB fallback: write lead, then audit; roll back lead if audit fails.
      try {
        const doc = await Lead.create(lead);
        const savedId = String(doc._id);
        try {
          await AuditLog.create({ actor: "public", ...audit, entityId: savedId });
          return { id: savedId, reference: lead.reference, requestDigest: lead.requestDigest, deduplicated: false };
        } catch (auditErr) {
          await Lead.deleteOne({ _id: doc._id }).catch(() => {});
          throw auditErr;
        }
      } catch (fallbackErr) {
        if (isDuplicateKey(fallbackErr) && lead.idempotencyKey) {
          const existing = await Lead.findOne({ idempotencyKey: lead.idempotencyKey }).select("reference requestDigest").lean();
          if (existing) return { id: String(existing._id), reference: existing.reference, requestDigest: existing.requestDigest ?? undefined, deduplicated: true };
        }
        throw fallbackErr;
      }
    }
  },
};
