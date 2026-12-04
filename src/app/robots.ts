import type { MetadataRoute } from "next";
import { COMPANY } from "@/config/site";
import { isPreviewDeployment } from "@/config/env";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  if (isPreviewDeployment()) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/login", "/portal", "/admin", "/billing"] }], sitemap: `${COMPANY.url}/sitemap.xml` };
}
