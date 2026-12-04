import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({
  dbConfigured: true,
  isDev: true,
  connectError: null as Error | null,
  catCount: 0,
  svcCount: 0,
  cats: [] as Record<string, unknown>[],
  svcs: [] as Record<string, unknown>[],
  feesCount: 0,
  pricedCount: 0,
  settingsCount: 0,
  fees: [] as Record<string, unknown>[],
  rules: [] as Record<string, unknown>[],
  settings: null as Record<string, unknown> | null,
  pricedServices: [] as Record<string, unknown>[],
  intl: [] as Record<string, unknown>[],
}));

vi.mock("@/config/env", () => ({
  get isDev() { return state.isDev; },
  env: { MONGODB_URI: "mongodb://mocked", MONGODB_DB: "nexcore_test" },
  isPreviewDeployment: () => false,
  isTurnstileRequired: () => false,
  isTurnstileConfigured: () => false,
}));

vi.mock("@/server/db/mongodb", () => ({
  isDatabaseConfigured: () => state.dbConfigured,
  connectDB: async () => {
    if (state.connectError) throw state.connectError;
    return {};
  },
}));

vi.mock("@/server/models/Service", () => ({
  ServiceCategory: {
    collection: { countDocuments: async () => state.catCount },
    find: (q: Record<string, unknown>) => ({
      sort: () => ({
        lean: async () => state.cats.filter((c) => q.published === undefined || c.published === q.published),
      }),
      select: () => ({
        lean: async () => state.cats.filter((c) => q.published === undefined || c.published === q.published),
      }),
    }),
    findOne: (q: Record<string, unknown>) => ({
      lean: async () => state.cats.find((c) => c.slug === q.slug) ?? null,
    }),
  },
  Service: {
    collection: { countDocuments: async () => state.svcCount },
    find: (q: Record<string, unknown>) => {
      const filterRows = () =>
        state.svcs.filter((s) => {
          if (q.published !== undefined && s.published !== q.published) return false;
          if (q.division !== undefined && s.division !== q.division) return false;
          if (q.popular !== undefined && s.popular !== q.popular) return false;
          return true;
        });
      return {
        sort: () => ({
          select: () => ({ lean: async () => filterRows() }),
          limit: (n: number) => ({ lean: async () => filterRows().slice(0, n) }),
        }),
      };
    },
    findOne: (q: Record<string, unknown>) => ({
      lean: async () => state.svcs.find((s) => s.slug === q.slug && (q.published === undefined || s.published === q.published)) ?? null,
    }),
  },
}));

vi.mock("@/server/models/Pricing", () => ({
  GovernmentFeeSchedule: {
    collection: { countDocuments: async () => state.feesCount },
    find: () => ({ lean: async () => state.fees }),
  },
  ProfessionalFeeRule: {
    find: () => ({ lean: async () => state.rules }),
  },
  PricingSettings: {
    collection: { countDocuments: async () => state.settingsCount },
    findOne: () => ({ lean: async () => state.settings }),
  },
  PricedServiceModel: {
    collection: { countDocuments: async () => state.pricedCount },
    find: (q: Record<string, unknown>) => ({
      lean: async () => state.pricedServices.filter((p) => (q.published === undefined || p.published === q.published) && (q.archivedAt === undefined || p.archivedAt === q.archivedAt)),
    }),
  },
  InternationalPackageModel: {
    find: () => ({ lean: async () => state.intl }),
  },
}));

import {
  listDivisions,
  getService,
  searchServices,
  resetCatalogueRuntimeCache,
} from "@/server/repositories/service-repository";
import {
  getPricing,
  resetPricingRuntimeCache,
} from "@/server/pricing/pricing-repository";
import { TAX } from "@/config/pricing/settings";

describe("data repositories Scenarios A-F", () => {
  beforeEach(() => {
    resetCatalogueRuntimeCache();
    resetPricingRuntimeCache();
    state.dbConfigured = true;
    state.isDev = true;
    state.connectError = null;
    state.catCount = 0;
    state.svcCount = 0;
    state.cats = [];
    state.svcs = [];
    state.feesCount = 0;
    state.pricedCount = 0;
    state.settingsCount = 0;
    state.fees = [];
    state.rules = [];
    state.settings = null;
    state.pricedServices = [];
    state.intl = [];
  });

  it("Scenario A: serves verified seed data when MongoDB is not configured in dev", async () => {
    state.dbConfigured = false;
    const divs = await listDivisions();
    expect(divs.source).toBe("seed-file");
    expect(divs.divisions).toHaveLength(6);
    const svc = await getService("gst-registration");
    expect(svc?.name).toBe("GST Registration");
    const pricing = await getPricing();
    expect(pricing.source).toBe("seed-file");
    expect(pricing.services).toHaveLength(119);
  });

  it("Scenario B: serves verified local catalogue & pricing temporarily when MongoDB is connected but empty (uninitialized)", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const divs = await listDivisions();
    expect(divs.source).toBe("fallback");
    expect(divs.divisions).toHaveLength(6);
    const svc = await getService("gst-registration");
    expect(svc?.slug).toBe("gst-registration");
    const popular = await searchServices("", { popular: true, limit: 12 });
    expect(popular.length).toBeGreaterThan(0);

    const pricing = await getPricing();
    expect(pricing.source).toBe("fallback");
    expect(pricing.services).toHaveLength(119);

    // Transactional quotes still refuse uninitialized DB!
    await expect(getPricing({ allowFallback: false })).rejects.toThrow(/not initialized/i);
    warn.mockRestore();
  });

  it("Scenario C, E & F: serves updated MongoDB records and respects intentional unpublishing without resurrecting seed records", async () => {
    state.catCount = 1;
    state.svcCount = 2;
    state.cats = [
      { slug: "finance-accounting-compliance", name: "Finance (Updated DB Title)", short: "Finance", summary: "Updated", order: 0, published: true },
    ];
    state.svcs = [
      {
        slug: "gst-registration",
        division: "finance-accounting-compliance",
        name: "GST Registration (DB Managed)",
        summary: "Updated from MongoDB",
        documents: ["PAN", "Aadhaar"],
        documentsAreDefault: false,
        process: ["Review", "Submit"],
        faqs: [],
        popular: true,
        regulated: true,
        order: 0,
        published: true,
      },
      {
        slug: "accounting",
        division: "finance-accounting-compliance",
        name: "Accounting",
        summary: "Unpublished",
        published: false,
      },
    ];

    const divs = await listDivisions();
    expect(divs.source).toBe("database");
    expect(divs.divisions).toHaveLength(1);
    expect(divs.divisions[0].name).toBe("Finance (Updated DB Title)");
    expect(divs.divisions[0].services.map((s) => s.slug)).toEqual(["gst-registration"]);

    const publishedSvc = await getService("gst-registration");
    expect(publishedSvc?.name).toBe("GST Registration (DB Managed)");
    expect(publishedSvc?.divisionName).toBe("Finance (Updated DB Title)");

    // Intentionally unpublished service MUST remain 404/null, never fall back to seed!
    expect(await getService("accounting")).toBeNull();
  });

  it("Scenario D: handles connection failure/timeout via last-known-good cache and redacts URI credentials from logs", async () => {
    state.catCount = 1;
    state.svcCount = 1;
    state.cats = [{ slug: "finance-accounting-compliance", name: "DB Finance", short: "Finance", summary: "Live DB", order: 0, published: true }];
    state.svcs = [{ slug: "gst-registration", division: "finance-accounting-compliance", name: "DB GST Service", summary: "Live DB", published: true }];
    state.feesCount = 1;
    state.pricedCount = 1;
    state.settingsCount = 1;
    state.settings = { key: "default", ...TAX };
    state.pricedServices = [{ slug: "gst-registration", name: "DB GST Priced", category: "C", published: true, archivedAt: null }];

    const liveDivs = await listDivisions();
    expect(liveDivs.source).toBe("database");
    const livePricing = await getPricing();
    expect(livePricing.source).toBe("database");

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    state.connectError = new Error("connect failed mongodb+srv://dbuser:SuperSecret99@cluster.example.mongodb.net/nexcore");

    const fallbackDivs = await listDivisions();
    expect(fallbackDivs.source).toBe("fallback");
    expect(fallbackDivs.divisions[0].name).toBe("DB Finance");

    const fallbackPricing = await getPricing();
    expect(fallbackPricing.source).toBe("fallback");
    expect(fallbackPricing.services[0].name).toBe("DB GST Priced");

    // Transactional strict quote creation must fail closed during outage.
    await expect(getPricing({ allowFallback: false })).rejects.toThrow();

    const logged = warn.mock.calls.flat().join(" ");
    expect(logged).not.toContain("SuperSecret99");
    expect(logged).not.toContain("dbuser");
    warn.mockRestore();
  });
});
