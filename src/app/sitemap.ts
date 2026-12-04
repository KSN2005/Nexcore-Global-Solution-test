import { CALCULATORS } from "@/features/calc/lib/calculators";
import type { MetadataRoute } from "next";
import { COMPANY } from "@/config/site";
import { COUNTRY_PAGES } from "@/config/catalogue";
import { listDivisions } from "@/server/repositories/service-repository";

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const u = (p: string) => ({ url: `${COMPANY.url}${p}` });
  const { divisions } = await listDivisions();
  return [
    ...["", "/services", "/industries", "/solutions", "/products", "/about", "/contact", "/core", "/transparent-pricing", "/international-bookkeeping", "/us-bookkeeping", "/canada-bookkeeping", "/uae-bookkeeping", "/dubai-vat-accounting", "/calculators", ...CALCULATORS.map((c) => `/calculators/${c.slug}`)].map(u),
    ...divisions.map((d) => u(`/services/${d.slug}`)),
    ...divisions.flatMap((d) => d.services.map((s) => u(`/services/${d.slug}/${s.slug}`))),
    ...COUNTRY_PAGES.map((c) => u(`/solutions/${c.slug}`)),
  ];
}
