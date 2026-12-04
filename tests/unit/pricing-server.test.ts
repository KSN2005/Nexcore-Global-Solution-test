import { describe, expect, it, vi } from "vitest";
import { createQuote, type QuoteRepository } from "@/server/pricing/quote-service";
import { proposeChange, decideRevision, type AdminRepository, type Actor, type Revision } from "@/server/pricing/admin-service";
import { verifySources, pageHash } from "@/server/pricing/verification";
import { PRICED_SERVICES } from "@/config/pricing/services";
import { SEED_ENGINE_DATA } from "@/features/pricing/lib/catalog";
import { FEES } from "@/config/pricing/fees";

const pricing = { services: PRICED_SERVICES, data: SEED_ENGINE_DATA };
const quoteRepo = () => { const saved: unknown[] = []; const r: QuoteRepository = { save: async (q) => { saved.push(q); }, audit: async () => {} }; return { r, saved }; };
const contact = { name: "Asha Rao", email: "asha@example.com" };

describe("quotations (server-side)", () => {
  it("14. recalculates on the server and ignores a client total", async () => {
    const { r, saved } = quoteRepo();
    const res = await createQuote({ serviceSlug: "udyam-registration", inputs: {}, contact, consent: true, total: 1 }, pricing, r, new Date("2026-11-20"));
    expect(res.ok).toBe(true);
    if (res.ok) { expect(res.quote.totals.total).toBe(236_000); expect(res.quote.approval).toBe("not_required"); }
    expect(saved).toHaveLength(1);
  });
  it("an unverified quote is never issued without a warning and manual review", async () => {
    const { r } = quoteRepo();
    const res = await createQuote({ serviceSlug: "private-limited-company", inputs: { state: "Delhi" }, contact, consent: true }, pricing, r);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.quote.approval).toBe("needs_review");
      expect(res.quote.warnings[0]).toMatch(/confirm this quotation before you pay/);
      expect(res.quote.warnings.join(" ")).toMatch(/subject to official verification/);
    }
  });
  it("requires consent and a way to reach the customer", async () => {
    const { r } = quoteRepo();
    const res = await createQuote({ serviceSlug: "gst-registration", contact: { name: "A B" }, consent: false }, pricing, r);
    expect(res.ok).toBe(false);
    if (!res.ok && res.kind === "validation") { expect(res.fields.consent).toBeDefined(); expect(res.fields["contact.email"]).toBeDefined(); }
  });
});

function memRepo() {
  const store: Record<string, Record<string, unknown>> = { "fee:tm-application": { key: "tm-application", status: "verified" } };
  const revs = new Map<string, Revision>(); const log: string[] = []; let n = 0;
  const repo: AdminRepository = {
    get: async (e, k) => store[`${e}:${k}`] ?? null,
    createRevision: async (r) => { const rev = { ...r, id: String(++n) }; revs.set(rev.id, rev); return rev; },
    getRevision: async (id) => revs.get(id) ?? null,
    decide: async (id, status, by) => { const r = revs.get(id)!; revs.set(id, { ...r, status, approvedBy: by }); },
    apply: async (e, k, after) => { store[`${e}:${k}`] = { ...(store[`${e}:${k}`] ?? {}), ...after }; },
    audit: async (e) => { log.push(e.action); },
  };
  return { repo, store, log };
}
const editor: Actor = { id: "u1", kind: "human", roles: ["pricing_editor"] };
const approver: Actor = { id: "u2", kind: "human", roles: ["pricing_approver"] };
const bot: Actor = { id: "job", kind: "system", roles: ["admin"] };

describe("12 & 13. admin pricing changes", () => {
  const change = { entity: "fee", entityKey: "tm-application", reason: "IP India revised the TM-A fee schedule.",
    after: { status: "verified", evidenceUrl: "https://ipindia.gov.in/fees", lastVerified: "2026-12-01", rule: { type: "fixed", amount: 1 } } };

  it("a change is proposed, approved by someone else, applied and audit-logged", async () => {
    const { repo, store, log } = memRepo();
    const p = await proposeChange(change, editor, repo);
    expect(p.ok).toBe(true);
    expect(store["fee:tm-application"].status).toBe("verified"); // not live yet
    if (!p.ok) return;
    expect((await decideRevision(p.value.id, "approve", editor, repo)).ok).toBe(false); // editor lacks approver role
    const self = await decideRevision(p.value.id, "approve", { ...approver, id: "u1" }, repo);
    expect(self.ok).toBe(false); // same person cannot approve their own change
    const d = await decideRevision(p.value.id, "approve", approver, repo);
    expect(d.ok).toBe(true);
    expect(store["fee:tm-application"].lastVerified).toBe("2026-12-01");
    expect(log).toEqual(["pricing.propose", "pricing.approve"]);
  });
  it("automated jobs cannot propose fee changes", async () => {
    const { repo } = memRepo();
    expect((await proposeChange(change, bot, repo)).ok).toBe(false);
  });
  it("a verified fee needs an official source and a date", async () => {
    const { repo } = memRepo();
    const r = await proposeChange({ ...change, after: { status: "verified", evidenceUrl: "https://competitor.example.com/prices" } }, editor, repo);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.fields ?? {})).toEqual(expect.arrayContaining(["evidenceUrl", "lastVerified"]));
  });
});

describe("source verification job", () => {
  it("records a baseline, flags changes, stale and unreachable sources, and never edits fees", async () => {
    const tm = { ...FEES.find((f) => f.key === "tm-application")! };
    const fetcher = vi.fn(async () => ({ ok: true, status: 200, text: "<p>TM-A 4,500</p>" }));
    const first = await verifySources([tm], fetcher, new Date("2026-11-20"));
    expect(first[0]).toMatchObject({ result: "unchanged", contentHash: pageHash("<p>TM-A 4,500</p>") });
    const changed = await verifySources([{ ...tm, contentHash: "old" }], fetcher, new Date("2026-11-20"));
    expect(changed[0].result).toBe("changed");
    const stale = await verifySources([tm], fetcher, new Date("2027-06-01"));
    expect(stale.map((f) => f.result)).toContain("stale");
    const down = await verifySources([tm], async () => { throw new Error("timeout"); });
    expect(down[0].result).toBe("unreachable");
    expect(tm.status).toBe("verified");
  });
});

import { pricingAnswer } from "@/features/pricing/lib/assistant";
import { INTERNATIONAL_PACKAGES } from "@/config/pricing/international";
describe("CORE pricing answers", () => {
  const ctx = { services: PRICED_SERVICES, data: SEED_ENGINE_DATA, international: INTERNATIONAL_PACKAGES };
  it("prices a trademark for an individual from the approved schedule", () => {
    const a = pricingAnswer("How much does trademark registration cost for an individual?", ctx, new Date("2026-11-20"))!;
    expect(a.service?.slug).toBe("trademark-registration");
    expect(a.breakdown?.totals.government).toBe(450_000);
    expect(a.sources?.[0].url).toMatch(/ipindia\.gov\.in/);
  });
  it("asks for missing variables and does not guess stamp duty", () => {
    const a = pricingAnswer("What is the total cost of private limited company registration in Delhi?", ctx)!;
    expect(a.breakdown?.status).toBe("incomplete");
    expect(a.escalate).toBe(true);
    expect(a.text).toMatch(/subject to official verification/);
  });
  it("answers documents cleanly, hides unapproved repo defaults on international packages, and quotes US$10 only when explicitly approved", () => {
    expect(pricingAnswer("Which documents are required for GST registration?", ctx)!.bullets!.length).toBeGreaterThan(3);
    const usUnapproved = pricingAnswer("How much does bookkeeping cost for a USA business?", ctx, new Date("2026-11-20"))!;
    expect(usUnapproved.kind).toBe("international");
    expect(usUnapproved.priceApproved).toBe(false);
    expect(usUnapproved.text).toMatch(/Contact for pricing/);
    expect(usUnapproved.text).not.toMatch(/US\$10/);

    const approvedCtx = {
      services: PRICED_SERVICES,
      data: {
        ...SEED_ENGINE_DATA,
        tax: { ...SEED_ENGINE_DATA.tax, reviewedBy: "ca-1", reviewedOn: "2026-11-20" },
      },
      international: INTERNATIONAL_PACKAGES.map((p) =>
        p.key === "us-bookkeeping"
          ? { ...p, billingUnit: "per month", includedTransactions: 50, priceApproved: true, approvedBy: "partner-1", approvedAt: "2026-11-20" }
          : p,
      ),
    };
    const usApproved = pricingAnswer("How much does bookkeeping cost for a USA business?", approvedCtx, new Date("2026-11-20"))!;
    expect(usApproved.priceApproved).toBe(true);
    expect(usApproved.text).toMatch(/US\$10/);
    expect(usApproved.text).toMatch(/per month/);
  });
});
