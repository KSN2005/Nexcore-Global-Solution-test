import "server-only";
import { connectDB, isDatabaseConfigured } from "@/server/db/mongodb";
import { redactDbError } from "@/server/db/bootstrap";
import { Service, ServiceCategory } from "@/server/models/Service";
import { DIVISIONS, allServices } from "@/config/catalogue";
import { isDev } from "@/config/env";

export type ServiceView = {
  slug: string; name: string; summary: string; division: string; divisionName: string;
  documents: string[]; documentsAreDefault: boolean; process: string[]; faqs: { q: string; a: string }[];
  popular: boolean; regulated: boolean; pricingMode: "quote" | "fixed";
};
export type DivisionView = { slug: string; name: string; short: string; summary: string; services: { slug: string; name: string; summary: string }[] };
export type CatalogueSource = "database" | "seed-file" | "fallback";

type CachedCatalogue = {
  divisions: DivisionView[];
  servicesBySlug: Map<string, ServiceView>;
  allServices: ServiceView[];
};

let lastKnownGood: CachedCatalogue | null = null;
let warnedUninitialized = false;
let lastOutageWarnAt = 0;

function seedDivisions(): DivisionView[] {
  return DIVISIONS.map((d) => ({
    slug: d.slug,
    name: d.name,
    short: d.short,
    summary: d.summary,
    services: allServices()
      .filter((s) => s.division === d.slug)
      .map(({ slug, name, summary }) => ({ slug, name, summary })),
  }));
}

function seedServices(): ServiceView[] {
  return allServices().map((s) => ({ ...s, pricingMode: "quote" as const }));
}

function warnUninitializedOnce() {
  if (warnedUninitialized) return;
  warnedUninitialized = true;
  console.warn("catalogue.uninitialized: MongoDB is connected with empty catalogue collections; serving verified local catalogue until db:seed runs.");
}

function warnDbUnavailable(err: unknown) {
  const now = Date.now();
  if (now - lastOutageWarnAt > 30_000) {
    lastOutageWarnAt = now;
    console.warn("catalogue.db_unavailable:", redactDbError(err));
  }
}

export function resetCatalogueRuntimeCache() {
  lastKnownGood = null;
  warnedUninitialized = false;
  lastOutageWarnAt = 0;
}

/**
 * Reads the catalogue from MongoDB when configured and initialized.
 * - Unconfigured in dev: reads verified local seed data.
 * - Configured but empty (`0` categories AND `0` services): logs warning and serves local catalogue temporarily.
 * - DB temporarily unavailable: logs redacted error and serves last-known-good DB cache or local fallback.
 * - Initialized DB with `published: false` or deleted items: respects DB state strictly (never resurrects).
 */
export async function catalogueSource(): Promise<CatalogueSource> {
  if (isDatabaseConfigured()) return "database";
  if (isDev) return "seed-file";
  throw new Error("MONGODB_URI is required outside development");
}

export async function listDivisions(): Promise<{ source: CatalogueSource; divisions: DivisionView[] }> {
  const source = await catalogueSource();
  if (source === "seed-file") {
    return { source, divisions: seedDivisions() };
  }
  try {
    await connectDB();
    const [catTotal, svcTotal] = await Promise.all([
      ServiceCategory.collection.countDocuments({}, { limit: 1 }),
      Service.collection.countDocuments({}, { limit: 1 }),
    ]);
    if (catTotal === 0 && svcTotal === 0) {
      warnUninitializedOnce();
      return { source: "fallback", divisions: seedDivisions() };
    }
    const [cats, svcs] = await Promise.all([
      ServiceCategory.find({ published: true }).sort({ order: 1 }).lean(),
      Service.find({ published: true }).sort({ order: 1 }).select("slug name summary division").lean(),
    ]);
    const divisions: DivisionView[] = cats.map((c) => ({
      slug: c.slug,
      name: c.name,
      short: c.short,
      summary: c.summary ?? "",
      services: svcs.filter((s) => s.division === c.slug).map((s) => ({ slug: s.slug, name: s.name, summary: s.summary ?? "" })),
    }));
    if (lastKnownGood) {
      lastKnownGood.divisions = divisions;
    } else {
      lastKnownGood = { divisions, servicesBySlug: new Map(), allServices: [] };
    }
    return { source: "database", divisions };
  } catch (err) {
    warnDbUnavailable(err);
    return { source: "fallback", divisions: lastKnownGood?.divisions ?? seedDivisions() };
  }
}

export async function getService(slug: string): Promise<ServiceView | null> {
  const source = await catalogueSource();
  if (source === "seed-file") {
    const s = allServices().find((x) => x.slug === slug);
    return s ? { ...s, pricingMode: "quote" } : null;
  }
  try {
    await connectDB();
    const [catTotal, svcTotal] = await Promise.all([
      ServiceCategory.collection.countDocuments({}, { limit: 1 }),
      Service.collection.countDocuments({}, { limit: 1 }),
    ]);
    if (catTotal === 0 && svcTotal === 0) {
      warnUninitializedOnce();
      const s = allServices().find((x) => x.slug === slug);
      return s ? { ...s, pricingMode: "quote" } : null;
    }
    const s = await Service.findOne({ slug, published: true }).lean();
    if (!s) return null;
    const d = await ServiceCategory.findOne({ slug: s.division }).lean();
    if (d && d.published === false) return null;
    const view: ServiceView = {
      slug: s.slug,
      name: s.name,
      summary: s.summary ?? "",
      division: s.division,
      divisionName: d?.name ?? DIVISIONS.find((x) => x.slug === s.division)?.name ?? "",
      documents: s.documents ?? [],
      documentsAreDefault: !!s.documentsAreDefault,
      process: s.process ?? [],
      faqs: (s.faqs ?? []).map((f) => ({ q: f.q, a: f.a })),
      popular: !!s.popular,
      regulated: !!s.regulated,
      pricingMode: (s.pricingMode as "quote" | "fixed") ?? "quote",
    };
    if (!lastKnownGood) lastKnownGood = { divisions: seedDivisions(), servicesBySlug: new Map(), allServices: [] };
    lastKnownGood.servicesBySlug.set(slug, view);
    return view;
  } catch (err) {
    warnDbUnavailable(err);
    if (lastKnownGood?.servicesBySlug.has(slug)) {
      return lastKnownGood.servicesBySlug.get(slug)!;
    }
    const s = allServices().find((x) => x.slug === slug);
    return s ? { ...s, pricingMode: "quote" } : null;
  }
}

export async function searchServices(q: string, opts: { popular?: boolean; division?: string; limit?: number } = {}) {
  const rawLimit = Number(opts.limit ?? 20);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(Math.trunc(rawLimit), 100)) : 20;
  const source = await catalogueSource();
  const term = q.trim().toLowerCase().slice(0, 60);
  const filterSeed = (items: ServiceView[]) =>
    items
      .filter((s) => (!opts.popular || s.popular) && (!opts.division || s.division === opts.division))
      .filter((s) => !term || s.name.toLowerCase().includes(term) || s.summary.toLowerCase().includes(term))
      .slice(0, limit)
      .map(({ slug, name, summary, division, divisionName, regulated }) => ({ slug, name, summary, division, divisionName, regulated }));

  if (source === "seed-file") {
    return filterSeed(seedServices());
  }
  try {
    await connectDB();
    const [catTotal, svcTotal] = await Promise.all([
      ServiceCategory.collection.countDocuments({}, { limit: 1 }),
      Service.collection.countDocuments({}, { limit: 1 }),
    ]);
    if (catTotal === 0 && svcTotal === 0) {
      warnUninitializedOnce();
      return filterSeed(seedServices());
    }
    const filter: Record<string, unknown> = { published: true };
    if (opts.popular) filter.popular = true;
    if (opts.division) filter.division = opts.division;
    if (term) filter.name = { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    const [rows, cats] = await Promise.all([
      Service.find(filter).sort({ order: 1 }).limit(limit).lean(),
      ServiceCategory.find({ published: true }).select("slug name").lean(),
    ]);
    const names = Object.fromEntries(cats.map((c) => [c.slug, c.name]));
    return rows
      .filter((s) => (cats.length === 0 ? true : Boolean(names[s.division])))
      .map((s) => ({
        slug: s.slug,
        name: s.name,
        summary: s.summary ?? "",
        division: s.division,
        divisionName: names[s.division] ?? DIVISIONS.find((d) => d.slug === s.division)?.name ?? "",
        regulated: !!s.regulated,
      }));
  } catch (err) {
    warnDbUnavailable(err);
    const cached = lastKnownGood?.allServices.length ? lastKnownGood.allServices : seedServices();
    return filterSeed(cached);
  }
}
