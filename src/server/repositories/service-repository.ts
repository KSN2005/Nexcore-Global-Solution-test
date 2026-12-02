import "server-only";
import { connectDB, isDatabaseConfigured } from "@/server/db/mongodb";
import { Service, ServiceCategory } from "@/server/models/Service";
import { DIVISIONS, allServices } from "@/config/catalogue";
import { isDev } from "@/config/env";

export type ServiceView = {
  slug: string; name: string; summary: string; division: string; divisionName: string;
  documents: string[]; documentsAreDefault: boolean; process: string[]; faqs: { q: string; a: string }[];
  popular: boolean; regulated: boolean; pricingMode: "quote" | "fixed";
};
export type DivisionView = { slug: string; name: string; short: string; summary: string; services: { slug: string; name: string; summary: string }[] };
export type CatalogueSource = "database" | "seed-file";

/**
 * Reads the catalogue from MongoDB. In development only, when no database is
 * configured, it reads the same content from the seed file so the site can be
 * previewed. The source is returned so pages can say which one they used.
 */
export async function catalogueSource(): Promise<CatalogueSource> {
  if (isDatabaseConfigured()) return "database";
  if (isDev) return "seed-file";
  throw new Error("MONGODB_URI is required outside development");
}

export async function listDivisions(): Promise<{ source: CatalogueSource; divisions: DivisionView[] }> {
  const source = await catalogueSource();
  if (source === "seed-file") {
    return { source, divisions: DIVISIONS.map((d) => ({ slug: d.slug, name: d.name, short: d.short, summary: d.summary,
      services: allServices().filter((s) => s.division === d.slug).map(({ slug, name, summary }) => ({ slug, name, summary })) })) };
  }
  await connectDB();
  const [cats, svcs] = await Promise.all([
    ServiceCategory.find({ published: true }).sort({ order: 1 }).lean(),
    Service.find({ published: true }).sort({ order: 1 }).select("slug name summary division").lean(),
  ]);
  return { source, divisions: cats.map((c) => ({ slug: c.slug, name: c.name, short: c.short, summary: c.summary ?? "",
    services: svcs.filter((s) => s.division === c.slug).map((s) => ({ slug: s.slug, name: s.name, summary: s.summary ?? "" })) })) };
}

export async function getService(slug: string): Promise<ServiceView | null> {
  const source = await catalogueSource();
  if (source === "seed-file") {
    const s = allServices().find((x) => x.slug === slug);
    return s ? { ...s, pricingMode: "quote" } : null;
  }
  await connectDB();
  const s = await Service.findOne({ slug, published: true }).lean();
  if (!s) return null;
  const d = await ServiceCategory.findOne({ slug: s.division }).lean();
  return { slug: s.slug, name: s.name, summary: s.summary ?? "", division: s.division, divisionName: d?.name ?? "",
    documents: s.documents ?? [], documentsAreDefault: !!s.documentsAreDefault, process: s.process ?? [],
    faqs: (s.faqs ?? []).map((f) => ({ q: f.q, a: f.a })), popular: !!s.popular, regulated: !!s.regulated,
    pricingMode: (s.pricingMode as "quote" | "fixed") ?? "quote" };
}

export async function searchServices(q: string, opts: { popular?: boolean; division?: string; limit?: number } = {}) {
  const rawLimit = Number(opts.limit ?? 20);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(Math.trunc(rawLimit), 100)) : 20;
  const source = await catalogueSource();
  const term = q.trim().toLowerCase().slice(0, 60);
  if (source === "seed-file") {
    return allServices()
      .filter((s) => (!opts.popular || s.popular) && (!opts.division || s.division === opts.division))
      .filter((s) => !term || s.name.toLowerCase().includes(term) || s.summary.toLowerCase().includes(term))
      .slice(0, limit).map(({ slug, name, summary, division, divisionName, regulated }) => ({ slug, name, summary, division, divisionName, regulated }));
  }
  await connectDB();
  const filter: Record<string, unknown> = { published: true };
  if (opts.popular) filter.popular = true;
  if (opts.division) filter.division = opts.division;
  if (term) filter.name = { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  const rows = await Service.find(filter).sort({ order: 1 }).limit(limit).lean();
  const names = Object.fromEntries(DIVISIONS.map((d) => [d.slug, d.name]));
  return rows.map((s) => ({ slug: s.slug, name: s.name, summary: s.summary ?? "", division: s.division, divisionName: names[s.division] ?? "", regulated: !!s.regulated }));
}
