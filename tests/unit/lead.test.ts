import { describe, it, expect } from "vitest";
import { leadInputSchema } from "@/features/contact/schemas/lead";
import { createLead, type LeadRepository, type NewLead } from "@/server/services/lead-service";

const good = { name: "Demo Customer", email: "demo@example.com", topic: "GST", message: "Need GST registration for a new company.", consent: true };

function memoryRepo() {
  const leads: NewLead[] = []; const audits: unknown[] = [];
  const repo: LeadRepository = { async create(l) { leads.push(l); return { id: `id-${leads.length}` }; }, async audit(a) { audits.push(a); } };
  return { repo, leads, audits };
}
const ctx = { ip: "203.0.113.9", userAgent: "vitest" };

describe("lead validation", () => {
  it("accepts a complete enquiry", () => { expect(leadInputSchema.safeParse(good).success).toBe(true); });
  it.each([
    ["no contact method", { ...good, email: "" }, "email"],
    ["bad email", { ...good, email: "nope" }, "email"],
    ["bad phone", { ...good, email: "", phone: "abc" }, "phone"],
    ["short message", { ...good, message: "hi" }, "message"],
    ["no consent", { ...good, consent: false }, "consent"],
    ["unknown topic", { ...good, topic: "Lottery" }, "topic"],
    ["past date", { ...good, preferredDate: "2000-01-01" }, "preferredDate"],
    ["short name", { ...good, name: "A" }, "name"],
  ])("rejects %s", (_n, input, field) => {
    const r = leadInputSchema.safeParse(input);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.path[0])).toContain(field);
  });
  it("accepts phone without email", () => { expect(leadInputSchema.safeParse({ ...good, email: "", phone: "+91 93183 87366" }).success).toBe(true); });
});

describe("createLead service", () => {
  it("stores a normalised lead with consent, hashed IP and an audit entry", async () => {
    const m = memoryRepo();
    const r = await createLead({ ...good, country: "in", company: "  Acme  " }, ctx, m.repo);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.reference).toMatch(/^NXL-[0-9A-F]{8}$/);
    const lead = m.leads[0];
    expect(lead.country).toBe("IN");
    expect(lead.company).toBe("Acme");
    expect(lead.consent.contact).toBe(true);
    expect(lead.meta.ipHash).not.toContain("203.0.113.9");
    expect(lead.meta.ipHash).toHaveLength(32);
    expect(m.audits).toHaveLength(1);
  });
  it("says a dated request is not a confirmed booking", async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const r = await createLead({ ...good, preferredDate: tomorrow, preferredSlot: "morning" }, ctx, memoryRepo().repo);
    expect(r.ok && r.message).toMatch(/not a confirmed booking/);
  });
  it("returns field errors and stores nothing on invalid input", async () => {
    const m = memoryRepo();
    const r = await createLead({ ...good, email: "x" }, ctx, m.repo);
    expect(r).toMatchObject({ ok: false, kind: "validation" });
    expect(m.leads).toHaveLength(0);
  });
  it("flags the honeypot as spam and stores nothing", async () => {
    const m = memoryRepo();
    expect(await createLead({ ...good, website: "http://spam" }, ctx, m.repo)).toEqual({ ok: false, kind: "spam" });
    expect(m.leads).toHaveLength(0);
  });
});
