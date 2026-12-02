import "server-only";
import { connectDB, isDatabaseConfigured } from "@/server/db/mongodb";
import { isDev } from "@/config/env";
import {
  GovernmentFeeSchedule, InternationalPackageModel, PricedServiceModel, PricingSettings, ProfessionalFeeRule,
} from "@/server/models/Pricing";
import { PRICED_SERVICES } from "@/config/pricing/services";
import { INTERNATIONAL_PACKAGES, type InternationalPackage } from "@/config/pricing/international";
import { SEED_ENGINE_DATA } from "@/features/pricing/lib/catalog";
import type { EngineData } from "@/features/pricing/lib/engine";
import type { FeeComponent, PricedService, ProfessionalFeeRule as PFR, TaxSettings } from "@/features/pricing/lib/types";

export type PricingSnapshot = {
  source: "database" | "seed-file";
  services: PricedService[];
  data: EngineData;
  international: InternationalPackage[];
};

/**
 * Approved pricing data. MongoDB when configured; in development only, the reviewed
 * seed file, so the site can be previewed. Production without a database fails loudly.
 */
export async function getPricing(): Promise<PricingSnapshot> {
  if (!isDatabaseConfigured()) {
    if (!isDev) throw new Error("MONGODB_URI is required outside development");
    return { source: "seed-file", services: PRICED_SERVICES, data: SEED_ENGINE_DATA, international: INTERNATIONAL_PACKAGES };
  }
  await connectDB();
  const [fees, rules, settings, services, intl] = await Promise.all([
    GovernmentFeeSchedule.find({ archivedAt: null }).lean(),
    ProfessionalFeeRule.find().lean(),
    PricingSettings.findOne({ key: "default" }).lean(),
    PricedServiceModel.find({ published: true, archivedAt: null }).lean(),
    InternationalPackageModel.find().lean(),
  ]);
  if (!settings) throw new Error("Pricing settings are missing; run `npm run seed`.");
  const strip = <T extends object>(d: T) => { const { _id, __v, createdAt, updatedAt, ...rest } = d as Record<string, unknown>; void _id; void __v; void createdAt; void updatedAt; return rest; };
  return {
    source: "database",
    services: services.map((s) => strip(s) as unknown as PricedService),
    data: {
      fees: Object.fromEntries(fees.map((f) => [f.key, strip(f) as unknown as FeeComponent])),
      professional: Object.fromEntries(rules.map((r) => [r.key, strip(r) as unknown as PFR])),
      tax: strip(settings) as unknown as TaxSettings,
    },
    international: intl.map((p) => strip(p) as unknown as InternationalPackage),
  };
}
