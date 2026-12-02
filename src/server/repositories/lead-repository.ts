import "server-only";
import { connectDB } from "@/server/db/mongodb";
import { Lead } from "@/server/models/Lead";
import { AuditLog } from "@/server/models/AuditLog";
import type { LeadRepository } from "@/server/services/lead-service";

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
};
