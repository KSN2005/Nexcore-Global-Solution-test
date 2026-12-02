/**
 * Loads the service catalogue into MongoDB. Safe to re-run: upserts by slug and
 * never touches prices or admin edits to fields it doesn't own.
 *   MONGODB_URI=... npm run seed
 */
import mongoose from "mongoose";
import { DIVISIONS, allServices } from "../src/config/catalogue";
import { Service, ServiceCategory } from "../src/server/models/Service";
import { GovernmentFeeSchedule, GovernmentPortal, InternationalPackageModel, PricedServiceModel, PricingSettings, ProfessionalFeeRule } from "../src/server/models/Pricing";
import { FEES } from "../src/config/pricing/fees";
import { PORTALS } from "../src/config/pricing/sources";
import { PRICED_SERVICES } from "../src/config/pricing/services";
import { PROFESSIONAL_RULES, TAX } from "../src/config/pricing/settings";
import { INTERNATIONAL_PACKAGES } from "../src/config/pricing/international";

/** Pricing is inserted once and never overwritten: later changes go through approved revisions. */
async function seedPricing() {
  const once = async (m: { updateOne: (...a: never[]) => Promise<unknown> }, filter: object, doc: object) =>
    (m.updateOne as (f: object, u: object, o: object) => Promise<unknown>)(filter, { $setOnInsert: doc }, { upsert: true });
  for (const p of PORTALS) await once(GovernmentPortal, { key: p.key }, p);
  for (const f of FEES) await once(GovernmentFeeSchedule, { key: f.key }, f);
  for (const r of PROFESSIONAL_RULES) await once(ProfessionalFeeRule, { key: r.key }, r);
  await once(PricingSettings, { key: "default" }, { key: "default", ...TAX });
  for (const s of PRICED_SERVICES) await once(PricedServiceModel, { slug: s.slug }, s);
  for (const p of INTERNATIONAL_PACKAGES) await once(InternationalPackageModel, { key: p.key }, p);
  console.log(`Pricing: ${FEES.length} fee schedules, ${PRICED_SERVICES.length} services, ${INTERNATIONAL_PACKAGES.length} international packages (new records only).`);
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Set MONGODB_URI first");
  await mongoose.connect(uri, { dbName: process.env.MONGODB_DB || "nexcore" });
  await Promise.all([ServiceCategory.syncIndexes(), Service.syncIndexes()]);
  for (const [i, d] of DIVISIONS.entries()) {
    await ServiceCategory.updateOne({ slug: d.slug }, { $set: { name: d.name, short: d.short, summary: d.summary, order: i } }, { upsert: true });
  }
  let n = 0;
  for (const s of allServices()) {
    await Service.updateOne(
      { slug: s.slug },
      { $set: { division: s.division, name: s.name, summary: s.summary, documents: s.documents, documentsAreDefault: s.documentsAreDefault,
                process: s.process, faqs: s.faqs, popular: s.popular, regulated: s.regulated, keywords: s.keywords ?? [], order: s.order },
        $setOnInsert: { pricingMode: "quote", published: true } },
      { upsert: true },
    );
    n++;
  }
  console.log(`Seeded ${DIVISIONS.length} divisions and ${n} services.`);
  await seedPricing();
  await mongoose.disconnect();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
