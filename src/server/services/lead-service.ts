import { randomBytes, createHash } from "node:crypto";
import { leadInputSchema, CONSENT_TEXT, type LeadParsed } from "@/features/contact/schemas/lead";

export type NewLead = {
  reference: string; idempotencyKey?: string; requestDigest?: string;
  name: string; email?: string; phone?: string; company?: string; country?: string;
  topic: string; serviceSlug?: string; message: string; preferredDate?: Date; preferredSlot?: "morning" | "afternoon" | "evening";
  source: "website" | "core" | "package_builder"; consent: { contact: true; text: string; at: Date }; meta: { ipHash: string; userAgent: string };
};
export interface LeadRepository {
  create(lead: NewLead): Promise<{ id: string }>;
  audit(entry: { action: string; entity: string; entityId: string; data: Record<string, unknown> }): Promise<void>;
  remove?(id: string): Promise<void>;
  findByIdempotencyKey?(key: string): Promise<{ id: string; reference: string; requestDigest?: string } | null>;
  createWithAudit?(
    lead: NewLead,
    audit: { action: string; entity: string; data: Record<string, unknown> },
  ): Promise<{ id: string; reference: string; requestDigest?: string; deduplicated?: boolean }>;
}

export type CreateLeadResult =
  | { ok: true; id: string; reference: string; message: string; lead: NewLead; deduplicated: boolean }
  | { ok: false; kind: "validation"; fields: Record<string, string> }
  | { ok: false; kind: "conflict" }
  | { ok: false; kind: "spam" };

export function newReference() { return "NXL-" + randomBytes(4).toString("hex").toUpperCase(); }

export function leadDigest(v: LeadParsed) {
  return createHash("sha256")
    .update(JSON.stringify([
      v.name, v.email ?? "", v.phone ?? "", v.company ?? "", v.country?.toUpperCase() ?? "",
      v.topic, v.serviceSlug ?? "", v.message, v.preferredDate ?? "", v.preferredSlot ?? "", v.source,
    ]))
    .digest("hex");
}

/** Validates, normalises and stores an enquiry idempotently. Business logic only: no HTTP, no Mongoose. */
export async function createLead(raw: unknown, ctx: { ip: string; userAgent: string }, repo: LeadRepository): Promise<CreateLeadResult> {
  const parsed = leadInputSchema.safeParse(raw);
  if (!parsed.success) {
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return { ok: false, kind: "spam" };
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0] ?? "form")] ??= i.message;
    return { ok: false, kind: "validation", fields };
  }
  const v: LeadParsed = parsed.data;
  const requestDigest = leadDigest(v);
  const message = v.preferredDate
    ? "Consultation request received. This is a request, not a confirmed booking: we'll contact you to confirm a time."
    : "Enquiry received. Our team will reply within one working day.";
  const lead: NewLead = {
    reference: newReference(), idempotencyKey: v.idempotencyKey || undefined, requestDigest,
    name: v.name, email: v.email || undefined, phone: v.phone || undefined, company: v.company || undefined,
    country: v.country?.toUpperCase() || undefined, topic: v.topic, serviceSlug: v.serviceSlug || undefined, message: v.message,
    preferredDate: v.preferredDate ? new Date(v.preferredDate + "T00:00:00Z") : undefined,
    preferredSlot: v.preferredSlot || undefined, source: v.source,
    consent: { contact: true, text: CONSENT_TEXT, at: new Date() },
    // Store a salted hash, not the raw IP.
    meta: { ipHash: createHash("sha256").update("nexcore:" + ctx.ip).digest("hex").slice(0, 32), userAgent: ctx.userAgent.slice(0, 200) },
  };
  if (v.idempotencyKey && repo.findByIdempotencyKey) {
    const existing = await repo.findByIdempotencyKey(v.idempotencyKey);
    if (existing) {
      if (existing.requestDigest && existing.requestDigest !== requestDigest) {
        return { ok: false, kind: "conflict" };
      }
      return { ok: true, id: existing.id, reference: existing.reference, message, lead: { ...lead, reference: existing.reference }, deduplicated: true };
    }
  }
  const auditData = { source: v.source, topic: v.topic };
  if (repo.createWithAudit) {
    const saved = await repo.createWithAudit(lead, { action: "lead.create", entity: "lead", data: auditData });
    if (saved.deduplicated && saved.requestDigest && saved.requestDigest !== requestDigest) {
      return { ok: false, kind: "conflict" };
    }
    return {
      ok: true,
      id: saved.id,
      reference: saved.reference,
      message,
      lead: { ...lead, reference: saved.reference },
      deduplicated: !!saved.deduplicated,
    };
  }
  const { id } = await repo.create(lead);
  try {
    await repo.audit({ action: "lead.create", entity: "lead", entityId: id, data: auditData });
  } catch (auditErr) {
    await repo.remove?.(id).catch(() => {});
    throw auditErr;
  }
  return { ok: true, id, reference: lead.reference, message, lead, deduplicated: false };
}
