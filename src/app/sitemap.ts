import { CALCULATORS } from "@/features/calc/lib/calculators";
import type { MetadataRoute } from "next";
import { COMPANY } from "@/config/site";
import { DIVISIONS, COUNTRY_PAGES, allServices } from "@/config/catalogue";
export default function sitemap(): MetadataRoute.Sitemap {
  const u = (p: string) => ({ url: `${COMPANY.url}${p}` });
  return [
    ...["", "/services", "/industries", "/solutions", "/products", "/about", "/contact", "/core", "/transparent-pricing", "/international-bookkeeping", "/us-bookkeeping", "/canada-bookkeeping", "/uae-bookkeeping", "/dubai-vat-accounting", "/calculators", ...CALCULATORS.map((c) => `/calculators/${c.slug}`)].map(u),
    ...DIVISIONS.map((d) => u(`/services/${d.slug}`)),
    ...allServices().map((s) => u(`/services/${s.division}/${s.slug}`)),
    ...COUNTRY_PAGES.map((c) => u(`/solutions/${c.slug}`)),
  ];
}
