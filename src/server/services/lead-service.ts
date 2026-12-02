import { randomBytes, createHash } from "node:crypto";
import { leadInputSchema, CONSENT_TEXT, type LeadParsed } from "@/features/contact/schemas/lead";

export type NewLead = {
  reference: string; name: string; email?: string; phone?: string; company?: string; country?: string;
  topic: string; serviceSlug?: string; message: string; preferredDate?: Date; preferredSlot?: "morning" | "afternoon" | "evening";
  source: "website" | "core" | "package_builder"; consent: { contact: true; text: string; at: Date }; meta: { ipHash: string; userAgent: string };
};
export interface LeadRepository {
  create(lead: NewLead): Promise<{ id: string }>;
  audit(entry: { action: string; entity: string; entityId: string; data: Record<string, unknown> }): Promise<void>;
}

export type CreateLeadResult =
  | { ok: true; id: string; reference: string; message: string }
  | { ok: false; kind: "validation"; fields: Record<string, string> }
  | { ok: false; kind: "spam" };

export function newReference() { return "NXL-" + randomBytes(4).toString("hex").toUpperCase(); }

/** Validates, normalises and stores an enquiry. Business logic only: no HTTP, no Mongoose. */
export async function createLead(raw: unknown, ctx: { ip: string; userAgent: string }, repo: LeadRepository): Promise<CreateLeadResult> {
  const parsed = leadInputSchema.safeParse(raw);
  if (!parsed.success) {
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return { ok: false, kind: "spam" };
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0] ?? "form")] ??= i.message;
    return { ok: false, kind: "validation", fields };
  }
  const v: LeadParsed = parsed.data;
  const reference = newReference();
  const lead: NewLead = {
    reference, name: v.name, email: v.email || undefined, phone: v.phone || undefined, company: v.company || undefined,
    country: v.country?.toUpperCase() || undefined, topic: v.topic, serviceSlug: v.serviceSlug || undefined, message: v.message,
    preferredDate: v.preferredDate ? new Date(v.preferredDate + "T00:00:00Z") : undefined,
    preferredSlot: v.preferredSlot || undefined, source: v.source,
    consent: { contact: true, text: CONSENT_TEXT, at: new Date() },
    // Store a salted hash, not the raw IP.
    meta: { ipHash: createHash("sha256").update("nexcore:" + ctx.ip).digest("hex").slice(0, 32), userAgent: ctx.userAgent.slice(0, 200) },
  };
  const { id } = await repo.create(lead);
  await repo.audit({ action: "lead.create", entity: "lead", entityId: id, data: { source: v.source, topic: v.topic } });
  const message = v.preferredDate
    ? "Consultation request received. This is a request, not a confirmed booking: we'll contact you to confirm a time."
    : "Enquiry received. Our team will reply within one working day.";
  return { ok: true, id, reference, message };
}
