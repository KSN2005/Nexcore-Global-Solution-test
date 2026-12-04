import { describe, it, expect } from "vitest";
import {
  applyMissingApprovedRecords,
  getApprovedBootstrapSpecs,
  inspectDatabaseReadiness,
  isStagingOrProdEnv,
  redactDbError,
  RETIRED_SLUGS,
  type BootstrapCollectionSpec,
  type BootstrapRole,
} from "@/server/db/bootstrap";
import { calculate } from "@/features/pricing/lib/engine";
import { SEED_ENGINE_DATA } from "@/features/pricing/lib/catalog";
import { SERVICE_MAP } from "@/config/pricing/services";
import { INTERNATIONAL_PACKAGES } from "@/config/pricing/international";
import {
  CONTACT_FOR_PRICING,
  isPackagePriceApproved,
  isServicePriceApproved,
  sanitizePublicCalculation,
} from "@/features/pricing/lib/approval";

function makeFakeSpec(
  name: string,
  role: BootstrapRole,
  idField: "slug" | "key",
  approvedRecords: Record<string, unknown>[],
  initialDocs: Record<string, unknown>[],
  opts?: { hasPublishedFlag?: boolean },
) {
  const docs = initialDocs.map((d) => ({ ...d }));
  const ops: string[] = [];

  const fakeModel = {
    collection: {
      find() {
        ops.push("find");
        return {
          async toArray() {
            return docs.map((d) => ({ ...d }));
          },
        };
      },
    },
    async updateOne(filter: Record<string, unknown>, update: Record<string, unknown>) {
      const id = filter[idField];
      ops.push(`updateOne:${String(id)}`);
      const exists = docs.some((d) => d[idField] === id);
      if (exists) {
        return { upsertedCount: 0, modifiedCount: 0 };
      }
      const toInsert = (update.$setOnInsert ?? {}) as Record<string, unknown>;
      docs.push({ ...toInsert });
      return { upsertedCount: 1, modifiedCount: 0 };
    },
  };

  const spec: BootstrapCollectionSpec = {
    name,
    role,
    idField,
    model: fakeModel as never,
    hasPublishedFlag: opts?.hasPublishedFlag,
    records: approvedRecords,
  };

  return { spec, docs, ops };
}

describe("database bootstrap & pre-build readiness helper", () => {
  it("redacts MongoDB credentials from error messages", () => {
    const out = redactDbError(
      new Error("connect failed mongodb+srv://adminUser:SuperSecretPw123@cluster0.example.mongodb.net/nexcore"),
    );
    expect(out).not.toContain("SuperSecretPw123");
    expect(out).not.toContain("adminUser");
    expect(out).toContain("mongodb+srv://[REDACTED]@cluster0.example.mongodb.net/nexcore");
  });

  it("enforces readiness outside development only", () => {
    expect(isStagingOrProdEnv({ APP_ENV: "development" })).toBe(false);
    expect(isStagingOrProdEnv({ APP_ENV: "staging" })).toBe(true);
    expect(isStagingOrProdEnv({ APP_ENV: "production" })).toBe(true);
    expect(isStagingOrProdEnv({ APP_ENV: "development", VERCEL_ENV: "preview" })).toBe(true);
    expect(isStagingOrProdEnv({ APP_ENV: "development", CONTEXT: "deploy-preview" })).toBe(true);
  });

  it("distinguishes build-required collections from optional portals and excludes retired slugs", () => {
    const specs = getApprovedBootstrapSpecs();
    const portalSpec = specs.find((s) => s.name === "governmentportals")!;
    expect(portalSpec.role).toBe("optional");
    for (const s of specs.filter((x) => x.name !== "governmentportals")) {
      expect(s.role).toBe("required");
    }
    for (const s of specs) {
      for (const r of s.records) {
        expect(RETIRED_SLUGS.has(String(r[s.idField]))).toBe(false);
      }
    }
    // Priced seed records must never be marked priceApproved by default
    const pricedSpec = specs.find((s) => s.name === "pricedservices")!;
    expect(pricedSpec.records.every((r) => r.priceApproved === false)).toBe(true);
  });

  it("does not block readiness when optional portals are missing or existing records are retired/unpublished", async () => {
    const reqSvc = makeFakeSpec(
      "services",
      "required",
      "slug",
      [{ slug: "gst-registration", name: "GST", published: true }],
      [{ slug: "gst-registration", name: "Retired GST", published: false }],
      { hasPublishedFlag: true },
    );
    const optPortal = makeFakeSpec(
      "governmentportals",
      "optional",
      "key",
      [{ key: "mca", authority: "MCA" }],
      [],
    );

    const plan = await inspectDatabaseReadiness([reqSvc.spec, optPortal.spec]);
    expect(plan.ready).toBe(true);
    expect(plan.requiredMissing).toBe(0);
    expect(plan.optionalMissing).toBe(1);
    expect(plan.collections[0].unpublishedOrArchivedMatching).toBe(1);
  });

  it("previews without writing and applies only missing records while preserving custom & unpublished docs", async () => {
    const svc = makeFakeSpec(
      "services",
      "required",
      "slug",
      [
        { slug: "gst-registration", name: "Approved GST", published: true },
        { slug: "itr-filing", name: "Approved ITR", published: true },
      ],
      [
        { slug: "gst-registration", name: "Custom GST Title", published: false, customNote: "keep" },
        { slug: "bespoke-audit", name: "Custom Audit", published: true },
      ],
      { hasPublishedFlag: true },
    );

    const preview = await inspectDatabaseReadiness([svc.spec]);
    expect(preview.ready).toBe(false);
    expect(preview.totalMissing).toBe(1);
    expect(svc.ops).toEqual(["find"]);

    const firstApply = await applyMissingApprovedRecords([svc.spec]);
    expect(firstApply.totalInserted).toBe(1);
    expect(svc.docs.find((d) => d.slug === "gst-registration")).toMatchObject({
      name: "Custom GST Title",
      published: false,
      customNote: "keep",
    });

    svc.ops.length = 0;
    const secondApply = await applyMissingApprovedRecords([svc.spec]);
    expect(secondApply.totalInserted).toBe(0);
    expect(secondApply.before.ready).toBe(true);
    expect(svc.ops).toEqual(["find"]);
  });
});

describe("separation of publication from human price approval", () => {
  it("never treats repository defaults as approved for domestic services or international packages", () => {
    const tm = SERVICE_MAP["trademark-registration"];
    const b = calculate(tm, { applicantType: "special", classes: 1, filingMode: "e" }, SEED_ENGINE_DATA, new Date("2026-12-01"));
    expect(isServicePriceApproved(tm, b, SEED_ENGINE_DATA)).toEqual({ approved: false, reason: "settings_unapproved" });

    const sanitized = sanitizePublicCalculation(tm, b, SEED_ENGINE_DATA);
    expect(sanitized.approved).toBe(false);
    expect(sanitized.displayPrice).toBe(CONTACT_FOR_PRICING);
    expect(sanitized.totals.total).toBeNull();
    expect(sanitized.totals.professional).toBeNull();

    for (const pkg of INTERNATIONAL_PACKAGES) {
      expect(isPackagePriceApproved(pkg, SEED_ENGINE_DATA.tax).approved).toBe(false);
    }
  });

  it("allows verified display only when settings, service, professional fee, and official fees are all explicitly approved", () => {
    const approvedEngineData = {
      ...SEED_ENGINE_DATA,
      tax: { ...SEED_ENGINE_DATA.tax, reviewedBy: "approver-1", reviewedOn: "2026-12-01" },
      professional: {
        ...SEED_ENGINE_DATA.professional,
        "in-standard": { ...SEED_ENGINE_DATA.professional["in-standard"], approvedBy: "approver-1", approvedAt: "2026-12-01" },
      },
    };
    const approvedTm = {
      ...SERVICE_MAP["trademark-registration"],
      priceApproved: true,
      approvedBy: "approver-1",
      approvedAt: "2026-12-01",
    };
    const b = calculate(approvedTm, { applicantType: "special", classes: 1, filingMode: "e" }, approvedEngineData, new Date("2026-12-01"));
    expect(isServicePriceApproved(approvedTm, b, approvedEngineData)).toEqual({ approved: true, reason: null });

    const sanitized = sanitizePublicCalculation(approvedTm, b, approvedEngineData);
    expect(sanitized.approved).toBe(true);
    expect(sanitized.totals.completeTotal).toBe(686_000);

    const canadaPkg = {
      ...INTERNATIONAL_PACKAGES.find((p) => p.key === "canada-bookkeeping")!,
      billingUnit: "per month",
      includedTransactions: 50,
      priceApproved: true,
      approvedBy: "approver-1",
      approvedAt: "2026-12-01",
    };
    expect(isPackagePriceApproved(canadaPkg, approvedEngineData.tax)).toEqual({ approved: true, reason: null });
  });
});
