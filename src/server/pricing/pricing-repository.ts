import "server-only";
import { connectDB, isDatabaseConfigured } from "@/server/db/mongodb";
import { redactDbError } from "@/server/db/bootstrap";
import { isDev } from "@/config/env";
import {
  GovernmentFeeSchedule, InternationalPackageModel, PricedServiceModel, PricingSettings, ProfessionalFeeRule,
} from "@/server/models/Pricing";
import { PRICED_SERVICES } from "@/config/pricing/services";
import { INTERNATIONAL_PACKAGES, type InternationalPackage } from "@/config/pricing/international";
import { TAX } from "@/config/pricing/settings";
import { SEED_ENGINE_DATA } from "@/features/pricing/lib/catalog";
import type { EngineData } from "@/features/pricing/lib/engine";
import type { FeeComponent, PricedService, ProfessionalFeeRule as PFR, TaxSettings } from "@/features/pricing/lib/types";

export type PricingSnapshot = {
  source: "database" | "seed-file" | "fallback";
  services: PricedService[];
  data: EngineData;
  international: InternationalPackage[];
};

let lastKnownGoodPricing: PricingSnapshot | null = null;
let warnedPricingUninitialized = false;
let lastPricingOutageWarnAt = 0;

function seedSnapshot(source: "seed-file" | "fallback"): PricingSnapshot {
  return { source, services: PRICED_SERVICES, data: SEED_ENGINE_DATA, international: INTERNATIONAL_PACKAGES };
}

export function resetPricingRuntimeCache() {
  lastKnownGoodPricing = null;
  warnedPricingUninitialized = false;
  lastPricingOutageWarnAt = 0;
}

/**
 * Approved pricing data. Uses MongoDB when configured and initialized.
 * - `allowFallback: true` (default for read-only public views): gracefully serves verified local data
 *   when uninitialized or last-known-good cache/local fallback during transient outages.
 * - `allowFallback: false` (transactional quote generation): fails loudly unless live MongoDB succeeds.
 */
export async function getPricing(opts?: { allowFallback?: boolean }): Promise<PricingSnapshot> {
  const allowFallback = opts?.allowFallback ?? true;

  if (!isDatabaseConfigured()) {
    if (!isDev) throw new Error("MONGODB_URI is required outside development");
    return seedSnapshot("seed-file");
  }

  try {
    await connectDB();
    const [feesCount, servicesCount, settingsCount] = await Promise.all([
      GovernmentFeeSchedule.collection.countDocuments({}, { limit: 1 }),
      PricedServiceModel.collection.countDocuments({}, { limit: 1 }),
      PricingSettings.collection.countDocuments({}, { limit: 1 }),
    ]);

    if (feesCount === 0 && servicesCount === 0 && settingsCount === 0) {
      if (!allowFallback) {
        throw new Error("Pricing database is not initialized; run `npm run db:seed`.");
      }
      if (!warnedPricingUninitialized) {
        warnedPricingUninitialized = true;
        console.warn("pricing.uninitialized: MongoDB is connected with empty pricing collections; serving verified local pricing data until initialized.");
      }
      return seedSnapshot("fallback");
    }

    const [fees, rules, settings, services, intl] = await Promise.all([
      GovernmentFeeSchedule.find({ archivedAt: null }).lean(),
      ProfessionalFeeRule.find().lean(),
      PricingSettings.findOne({ key: "default" }).lean(),
      PricedServiceModel.find({ published: true, archivedAt: null }).lean(),
      InternationalPackageModel.find().lean(),
    ]);

    if (!settings && !allowFallback) {
      throw new Error("Pricing settings are missing; run `npm run db:seed`.");
    }

    const strip = <T extends object>(d: T) => {
      const { _id, __v, createdAt, updatedAt, ...rest } = d as Record<string, unknown>;
      void _id; void __v; void createdAt; void updatedAt;
      return rest;
    };

    const effectiveTax: TaxSettings = settings
      ? (strip(settings) as unknown as TaxSettings)
      : { ...TAX };

    const snap: PricingSnapshot = {
      source: "database",
      services: services.map((s) => strip(s) as unknown as PricedService),
      data: {
        fees: Object.fromEntries(fees.map((f) => [f.key, strip(f) as unknown as FeeComponent])),
        professional: Object.fromEntries(rules.map((r) => [r.key, strip(r) as unknown as PFR])),
        tax: effectiveTax,
      },
      international: intl.map((p) => strip(p) as unknown as InternationalPackage),
    };
    lastKnownGoodPricing = snap;
    return snap;
  } catch (err) {
    if (!allowFallback) throw err;
    const now = Date.now();
    if (now - lastPricingOutageWarnAt > 30_000) {
      lastPricingOutageWarnAt = now;
      console.warn("pricing.db_unavailable:", redactDbError(err));
    }
    if (lastKnownGoodPricing) {
      return { ...lastKnownGoodPricing, source: "fallback" };
    }
    return seedSnapshot("fallback");
  }
}
