/**
 * Server-side quotation builder. Prices are always recalculated here from the
 * approved data; a total sent by the browser is ignored. A quote that is not fully
 * verified is saved as "needs_review" and carries its warnings.
 */
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { calculate, type EngineData } from "@/features/pricing/lib/engine";
import type { Breakdown, Inputs, PricedService } from "@/features/pricing/lib/types";

export const QUOTE_CONSENT_TEXT = "I agree that NexCore may contact me about this quotation.";

const inputValue = z.union([z.string().max(80), z.number().finite().min(0).max(1e12), z.boolean()]);
export const inputsSchema = z.record(z.string().regex(/^[a-zA-Z_]{1,40}$/), inputValue)
  .refine((r) => Object.keys(r).length <= 20, "Too many fields");

export const quoteRequestSchema = z.object({
  serviceSlug: z.string().regex(/^[a-z0-9-]{2,80}$/),
  inputs: inputsSchema.default({}),
  contact: z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(160).optional().or(z.literal("")),
    phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid phone number").optional().or(z.literal("")),
  }).refine((c) => !!(c.email || c.phone), { message: "Give an email or phone number", path: ["email"] }),
  consent: z.literal(true, { message: "Please agree to be contacted about this quotation" }),
  idempotencyKey: z.string().trim().min(8).max(80).regex(/^[a-zA-Z0-9_-]+$/).optional(),
  turnstileToken: z.string().trim().max(4096).optional(),
});

export type QuoteRecord = {
  reference: string; idempotencyKey?: string; requestDigest?: string;
  serviceSlug: string; inputs: Inputs; lines: Breakdown["lines"]; totals: Breakdown["totals"];
  status: Breakdown["status"]; approval: "not_required" | "needs_review"; warnings: string[]; assumptions: string[];
  contact: { name: string; email?: string; phone?: string }; consent: { contact: true; text: string; at: Date };
};
export interface QuoteRepository {
  save(q: QuoteRecord): Promise<void>;
  audit(entry: { action: string; entity: string; entityId: string; data: Record<string, unknown> }): Promise<void>;
  remove?(reference: string): Promise<void>;
  findByIdempotencyKey?(key: string): Promise<QuoteRecord | null>;
  saveWithAudit?(
    q: QuoteRecord,
    audit: { action: string; entity: string; entityId: string; data: Record<string, unknown> },
  ): Promise<{ quote: QuoteRecord; deduplicated?: boolean }>;
}

export type QuoteResult =
  | { ok: true; quote: QuoteRecord; breakdown?: Breakdown; deduplicated?: boolean }
  | { ok: false; kind: "validation"; fields: Record<string, string> }
  | { ok: false; kind: "conflict" }
  | { ok: false; kind: "not_found" };

export function newQuoteReference() { return "NXQ-" + randomBytes(4).toString("hex").toUpperCase(); }

function quoteDigest(p: z.output<typeof quoteRequestSchema>) {
  return createHash("sha256")
    .update(JSON.stringify([p.serviceSlug, p.inputs, p.contact.name, p.contact.email ?? "", p.contact.phone ?? ""]))
    .digest("hex");
}

export async function createQuote(raw: unknown, pricing: { services: PricedService[]; data: EngineData }, repo: QuoteRepository, now = new Date()): Promise<QuoteResult> {
  const p = quoteRequestSchema.safeParse(raw);
  if (!p.success) {
    const fields: Record<string, string> = {};
    for (const i of p.error.issues) fields[String(i.path.join(".") || "form")] ??= i.message;
    return { ok: false, kind: "validation", fields };
  }
  const service = pricing.services.find((s) => s.slug === p.data.serviceSlug);
  if (!service) return { ok: false, kind: "not_found" };
  const requestDigest = quoteDigest(p.data);
  if (p.data.idempotencyKey && repo.findByIdempotencyKey) {
    const existing = await repo.findByIdempotencyKey(p.data.idempotencyKey);
    if (existing) {
      if (existing.requestDigest && existing.requestDigest !== requestDigest) return { ok: false, kind: "conflict" };
      return { ok: true, quote: existing, deduplicated: true };
    }
  }
  const b = calculate(service, p.data.inputs, pricing.data, now);
  const quote: QuoteRecord = {
    reference: newQuoteReference(), idempotencyKey: p.data.idempotencyKey || undefined, requestDigest,
    serviceSlug: service.slug, inputs: p.data.inputs, lines: b.lines, totals: b.totals,
    status: b.status, approval: b.status === "verified" ? "not_required" : "needs_review",
    warnings: b.status === "verified" ? b.warnings : ["A NexCore professional will confirm this quotation before you pay anything.", ...b.warnings],
    assumptions: b.assumptions,
    contact: { name: p.data.contact.name, email: p.data.contact.email || undefined, phone: p.data.contact.phone || undefined },
    consent: { contact: true, text: QUOTE_CONSENT_TEXT, at: now },
  };
  const auditEntry = { action: "quote.create", entity: "Quotation", entityId: quote.reference, data: { service: service.slug, status: quote.status, total: quote.totals.total } };
  if (repo.saveWithAudit) {
    const saved = await repo.saveWithAudit(quote, auditEntry);
    if (saved.deduplicated && saved.quote.requestDigest && saved.quote.requestDigest !== requestDigest) {
      return { ok: false, kind: "conflict" };
    }
    return { ok: true, quote: saved.quote, breakdown: b, deduplicated: !!saved.deduplicated };
  }
  await repo.save(quote);
  try {
    await repo.audit(auditEntry);
  } catch (auditErr) {
    await repo.remove?.(quote.reference).catch(() => {});
    throw auditErr;
  }
  return { ok: true, quote, breakdown: b, deduplicated: false };
}
