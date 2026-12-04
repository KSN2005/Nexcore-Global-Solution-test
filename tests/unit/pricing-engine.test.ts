import { describe, expect, it } from "vitest";
import { calculate, effectiveStatus } from "@/features/pricing/lib/engine";
import { SEED_ENGINE_DATA as D } from "@/features/pricing/lib/catalog";
import { SERVICE_MAP as S, PRICED_SERVICES } from "@/config/pricing/services";
import { FEES } from "@/config/pricing/fees";
import { INTERNATIONAL_PACKAGES } from "@/config/pricing/international";
import type { EngineData } from "@/features/pricing/lib/engine";

const NOW = new Date("2026-11-20T00:00:00Z");
const gov = (b: ReturnType<typeof calculate>) => b.lines.filter((l) => l.kind === "government");

describe("pricing engine", () => {
  it("1. zero government fee: Udyam is ₹0, verified, ₹2,000 + 18% GST", () => {
    const b = calculate(S["udyam-registration"], {}, D, NOW);
    expect(b.totals.government).toBe(0);
    expect(b.totals.professional).toBe(200_000);
    expect(b.totals.tax).toBe(36_000);
    expect(b.totals.total).toBe(236_000);
    expect(b.status).toBe("verified");
  });

  it("2. fixed fee: IEC ₹500 + ₹2,000 + GST on the professional fee only", () => {
    const b = calculate(S["iec-registration"], {}, D, NOW);
    expect(b.totals.government).toBe(50_000);
    expect(b.totals.tax).toBe(36_000);
    expect(b.totals.total).toBe(50_000 + 200_000 + 36_000);
    expect(b.warnings.join(" ")).toMatch(/tax professional/);
  });

  it("3. state stamp duty: unknown state rate makes the quote incomplete, never ₹0", () => {
    const b = calculate(S["private-limited-company"], { state: "Delhi", authorisedCapital: 100000 }, D, NOW);
    const stamp = gov(b).find((l) => l.key === "stamp-duty-incorporation")!;
    expect(stamp.amount).toBeNull();
    expect(b.status).toBe("incomplete");
    expect(b.totals.government).toBeNull();
    expect(b.totals.total).toBeNull();
    expect(b.totals.completeTotal).toBeNull();
    expect(b.warnings.join(" ")).toMatch(/subject to official verification/);
    // with an administrator-approved state rate it is used
    const data: EngineData = { ...D, fees: { ...D.fees, "stamp-duty-incorporation": { ...D.fees["stamp-duty-incorporation"], status: "verified", lastVerified: "2026-11-19", rule: { type: "stateTable", field: "state", table: { Delhi: 20_000 } } } } };
    const b2 = calculate(S["private-limited-company"], { state: "Delhi", authorisedCapital: 100000 }, data, NOW);
    expect(gov(b2).find((l) => l.key === "stamp-duty-incorporation")!.amount).toBe(20_000);
  });

  it("4. capital-based MCA fee: ₹0 up to ₹15 lakh, unknown above", () => {
    const low = calculate(S["private-limited-company"], { state: "Delhi", authorisedCapital: 1_500_000 }, D, NOW);
    expect(gov(low).find((l) => l.key === "mca-incorporation")!.amount).toBe(0);
    const high = calculate(S["private-limited-company"], { state: "Delhi", authorisedCapital: 1_500_001 }, D, NOW);
    const l = gov(high).find((x) => x.key === "mca-incorporation")!;
    expect(l.amount).toBeNull();
    expect(l.status).toBe("unknown");
  });

  it("5 & 6. trademark per class by applicant type and filing mode", () => {
    const ind = calculate(S["trademark-registration"], { applicantType: "special", classes: 2, filingMode: "e" }, D, NOW);
    expect(ind.totals.government).toBe(900_000);
    expect(ind.status).toBe("verified");
    const co = calculate(S["trademark-registration"], { applicantType: "other", classes: 3, filingMode: "physical" }, D, NOW);
    expect(co.totals.government).toBe(3_000_000);
    expect(co.totals.professional).toBe(200_000); // not multiplied by classes
  });

  it("7. late filing: additional fee is labelled and counted separately", () => {
    const b = calculate(S["aoc-4"], { nominalCapital: 100000, daysLate: 10 }, D, NOW);
    const late = gov(b).find((l) => l.isAdditionalFee)!;
    expect(late.amount).toBe(100_000);
    expect(late.label).toMatch(/additional fee for delay/);
    expect(b.status).toBe("estimated"); // MCA slab is pending verification
    const onTime = calculate(S["aoc-4"], { nominalCapital: 100000, daysLate: 0 }, D, NOW);
    expect(gov(onTime).some((l) => l.isAdditionalFee)).toBe(false);
  });

  it("8. unknown government fee is never shown as zero", () => {
    const b = calculate(S["shops-establishment"], { state: "Maharashtra" }, D, NOW);
    expect(gov(b)[0].amount).toBeNull();
    expect(b.totals.government).toBeNull();
    expect(b.status).toBe("incomplete");
  });

  it("9. an expired source turns a verified fee into 'under review'", () => {
    const tm = FEES.find((f) => f.key === "tm-application")!;
    expect(effectiveStatus(tm, new Date("2027-06-01")).status).toBe("needs_review");
    const b = calculate(S["trademark-registration"], { applicantType: "special", classes: 1 }, D, new Date("2027-06-01"));
    expect(b.status).toBe("estimated");
    expect(b.warnings.join(" ")).toMatch(/re-verification/);
  });

  it("10. GST is 18% of the professional fee and the rate is a setting", () => {
    const b = calculate(S["gst-registration"], {}, { ...D, tax: { ...D.tax, professionalFeeGstRate: 12 } }, NOW);
    expect(b.totals.tax).toBe(24_000);
    const t = calculate(S["iec-registration"], {}, { ...D, tax: { ...D.tax, governmentFeeTreatment: "taxable" } }, NOW);
    expect(t.totals.tax).toBe(36_000 + 9_000);
  });

  it("11. international packages keep their currency and never carry the ₹2,000 fee", () => {
    const us = INTERNATIONAL_PACKAGES.find((p) => p.key === "us-bookkeeping")!;
    expect(us.currency).toBe("USD");
    expect(us.billingUnit).toBeNull();
    const uae = INTERNATIONAL_PACKAGES.find((p) => p.key === "uae-bookkeeping-vat")!;
    expect(uae).toMatchObject({ currency: "INR", startingAmount: 6000 });
    expect(uae.excludes).toContain("VAT return filing on the FTA portal");
  });

  it("missing variables are asked for, not guessed", () => {
    const b = calculate(S["private-limited-company"], { authorisedCapital: 100000 }, D, NOW);
    expect(b.missing).toContain("State");
    expect(b.status).not.toBe("verified");
  });

  it("FSSAI: 'not sure' band is unknown; registration × years", () => {
    expect(calculate(S["fssai-registration"], { licence: "registration", years: 5 }, D, NOW).totals.government).toBe(50_000);
    expect(calculate(S["fssai-registration"], { licence: "state", stateBand: "unsure" }, D, NOW).status).toBe("incomplete");
    expect(calculate(S["fssai-registration"], { licence: "central", centralBand: "7500", years: 2 }, D, NOW).totals.government).toBe(1_500_000);
  });

  it("custom quotes and packages show no professional amount", () => {
    expect(calculate(S["gst-notice-reply"], {}, D, NOW).status).toBe("custom_quote");
    expect(calculate(S["monthly-bookkeeping"], {}, D, NOW).totals.professional).toBeNull();
  });

  it("third-party charges without a price are flagged, not added", () => {
    const b = calculate(S["private-limited-company"], { state: "Delhi", directors: 2, tp_dsc: true }, D, NOW);
    expect(b.totals.thirdPartyUnpriced).toBe(1);
    expect(b.lines.find((l) => l.kind === "third_party")!.amount).toBeNull();
  });

  it("every service references fees that exist and has unique slugs", () => {
    const slugs = new Set<string>();
    for (const s of PRICED_SERVICES) {
      expect(slugs.has(s.slug)).toBe(false); slugs.add(s.slug);
      for (const f of s.fees) expect(D.fees[f], `${s.slug} → ${f}`).toBeDefined();
      if (!s.fees.length) expect(s.noGovernmentFiling, s.slug).toBe(true);
    }
    expect(PRICED_SERVICES.length).toBeGreaterThan(100);
  });

  it("only fees read on an official source are marked verified, with evidence and date", () => {
    for (const f of FEES.filter((x) => x.status === "verified")) {
      expect(f.evidenceUrl, f.key).toMatch(/^https:\/\/[^/]*(gov\.in|nic\.in|nsdl\.com)\//);
      expect(f.lastVerified, f.key).toBeDefined();
    }
  });
});
