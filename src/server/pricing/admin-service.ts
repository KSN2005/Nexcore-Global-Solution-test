/**
 * Pricing administration: every change is a revision that one person proposes and a
 * different person approves. Automated jobs and AI extraction cannot propose or
 * approve; they only raise PricingVerification flags. Everything is audit-logged.
 */
import { z } from "zod";

export type Actor = { id: string; kind: "human" | "system"; roles: ("pricing_editor" | "pricing_approver" | "admin")[] };
export type Entity = "fee" | "professional" | "settings" | "service" | "international";

export type Revision = {
  id: string; entity: Entity; entityKey: string; before: unknown; after: Record<string, unknown>;
  reason: string; evidenceUrl?: string; proposedBy: string; approvedBy?: string; status: "pending" | "approved" | "rejected";
};

export interface AdminRepository {
  get(entity: Entity, key: string): Promise<Record<string, unknown> | null>;
  createRevision(r: Omit<Revision, "id">): Promise<Revision>;
  getRevision(id: string): Promise<Revision | null>;
  decide(id: string, status: "approved" | "rejected", by: string): Promise<void>;
  apply(entity: Entity, key: string, after: Record<string, unknown>): Promise<void>;
  audit(entry: { actor: string; action: string; entity: string; entityId: string; data: Record<string, unknown> }): Promise<void>;
}

const OFFICIAL = /^https:\/\/([a-z0-9-]+\.)*(gov\.in|nic\.in|nsdl\.com|proteantech\.in)(\/|$)/i;
const paise = z.number().int().min(0).max(1e11);
const feeAfter = z.object({
  label: z.string().min(2).max(160).optional(),
  rule: z.record(z.string(), z.unknown()).refine((r) => typeof r.type === "string", "rule.type is required").optional(),
  status: z.enum(["verified", "pending", "needs_review", "unknown"]),
  evidenceUrl: z.string().url().optional(),
  reference: z.string().max(300).optional(),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  lastVerified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  notes: z.string().max(1000).optional(),
}).superRefine((v, ctx) => {
  if (v.status === "verified") {
    if (!v.evidenceUrl || !OFFICIAL.test(v.evidenceUrl)) ctx.addIssue({ code: "custom", path: ["evidenceUrl"], message: "A verified fee needs an official government source URL" });
    if (!v.lastVerified) ctx.addIssue({ code: "custom", path: ["lastVerified"], message: "A verified fee needs the date it was checked" });
  }
});
const SCHEMAS: Record<Entity, z.ZodType<Record<string, unknown>>> = {
  fee: feeAfter as unknown as z.ZodType<Record<string, unknown>>,
  professional: z.object({ amount: paise, scope: z.array(z.string().max(200)).max(12).optional(), label: z.string().max(120).optional() }),
  settings: z.object({ professionalFeeGstRate: z.number().min(0).max(28), governmentFeeTreatment: z.enum(["review", "pure_agent", "taxable"]), thirdPartyTreatment: z.enum(["review", "pure_agent", "taxable"]), reviewedBy: z.string().max(120).optional(), reviewedOn: z.string().optional() }),
  service: z.object({ name: z.string().min(2).max(160).optional(), summary: z.string().max(400).optional(), scope: z.array(z.string()).optional(), excludes: z.array(z.string()).optional(), documents: z.array(z.string()).optional(), timeline: z.string().max(300).optional(), published: z.boolean().optional(), pricing: z.enum(["standard", "custom_quote", "package", "third_party"]).optional(), fees: z.array(z.string()).optional() }).passthrough(),
  international: z.object({ startingAmount: z.number().min(0), currency: z.enum(["USD", "INR"]), billingUnit: z.string().max(40).nullable(), includedTransactions: z.number().int().min(0).nullable(), offersLocalCurrencyQuote: z.boolean().optional(), scope: z.array(z.string()).optional(), excludes: z.array(z.string()).optional() }).passthrough(),
};

export const proposalSchema = z.object({
  entity: z.enum(["fee", "professional", "settings", "service", "international"]),
  entityKey: z.string().regex(/^[a-z0-9-]{2,80}$/),
  after: z.record(z.string(), z.unknown()),
  reason: z.string().trim().min(10, "Explain the change").max(1000),
  evidenceUrl: z.string().url().optional(),
});

export type AdminResult<T> = { ok: true; value: T } | { ok: false; code: "forbidden" | "validation" | "not_found" | "conflict"; message: string; fields?: Record<string, string> };

const can = (a: Actor, role: Actor["roles"][number]) => a.kind === "human" && (a.roles.includes(role) || a.roles.includes("admin"));

export async function proposeChange(raw: unknown, actor: Actor, repo: AdminRepository): Promise<AdminResult<Revision>> {
  if (!can(actor, "pricing_editor")) return { ok: false, code: "forbidden", message: "Only a signed-in pricing editor can propose changes." };
  const p = proposalSchema.safeParse(raw);
  if (!p.success) return { ok: false, code: "validation", message: "Check the proposal.", fields: Object.fromEntries(p.error.issues.map((i) => [i.path.join("."), i.message])) };
  const a = SCHEMAS[p.data.entity].safeParse(p.data.after);
  if (!a.success) return { ok: false, code: "validation", message: "Check the new values.", fields: Object.fromEntries(a.error.issues.map((i) => [i.path.join("."), i.message])) };
  const before = await repo.get(p.data.entity, p.data.entityKey);
  if (!before && p.data.entity !== "service" && p.data.entity !== "fee") return { ok: false, code: "not_found", message: "Nothing to change with that key." };
  const rev = await repo.createRevision({ entity: p.data.entity, entityKey: p.data.entityKey, before, after: a.data, reason: p.data.reason, evidenceUrl: p.data.evidenceUrl, proposedBy: actor.id, status: "pending" });
  await repo.audit({ actor: actor.id, action: "pricing.propose", entity: p.data.entity, entityId: p.data.entityKey, data: { revision: rev.id } });
  return { ok: true, value: rev };
}

export async function decideRevision(id: string, decision: "approve" | "reject", actor: Actor, repo: AdminRepository): Promise<AdminResult<Revision>> {
  if (!can(actor, "pricing_approver")) return { ok: false, code: "forbidden", message: "Only a signed-in pricing approver can decide revisions." };
  const rev = await repo.getRevision(id);
  if (!rev) return { ok: false, code: "not_found", message: "Revision not found." };
  if (rev.status !== "pending") return { ok: false, code: "conflict", message: `This revision is already ${rev.status}.` };
  if (rev.proposedBy === actor.id) return { ok: false, code: "forbidden", message: "A change must be approved by someone other than the person who proposed it." };
  if (decision === "approve") {
    const today = new Date().toISOString().slice(0, 10);
    const stampedAfter = { ...rev.after };
    if (rev.entity === "settings") {
      stampedAfter.reviewedBy ??= actor.id;
      stampedAfter.reviewedOn ??= today;
    } else if (rev.entity === "professional") {
      stampedAfter.approvedBy ??= actor.id;
      stampedAfter.approvedAt ??= today;
    } else if (rev.entity === "service" || rev.entity === "international") {
      stampedAfter.priceApproved ??= true;
      stampedAfter.approvedBy ??= actor.id;
      stampedAfter.approvedAt ??= today;
    }
    await repo.apply(rev.entity, rev.entityKey, stampedAfter);
  }
  await repo.decide(id, decision === "approve" ? "approved" : "rejected", actor.id);
  await repo.audit({ actor: actor.id, action: `pricing.${decision}`, entity: rev.entity, entityId: rev.entityKey, data: { revision: id, before: rev.before, after: rev.after } });
  return { ok: true, value: { ...rev, status: decision === "approve" ? "approved" : "rejected", approvedBy: actor.id } };
}
