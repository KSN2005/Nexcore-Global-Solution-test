import type { MetadataRoute } from "next";
import { COMPANY } from "@/config/site";
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/login", "/portal", "/admin", "/billing"] }], sitemap: `${COMPANY.url}/sitemap.xml` };
}
