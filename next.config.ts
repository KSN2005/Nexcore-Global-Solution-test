import type { NextConfig } from "next";

const F = "/services/finance-accounting-compliance";
// Existing nexcoreglobalsolution.com URLs → new pages (permanent, keeps search rankings).
const LEGACY: [string, string][] = [
  ["/services/startup-business-formation", `${F}/company-registration`],
  ["/services/registrations-licences", `${F}/business-registration-and-licences`],
  ["/services/trademark-ip", `${F}/trademark-assistance`],
  ["/services/gst", `${F}/gst-registration`],
  ["/services/income-tax", `${F}/income-tax-returns`],
  ["/services/mca-roc-compliance", `${F}/roc-compliance`],
  ["/services/ongoing-compliance-advisory", `${F}/financial-advisory`],
  ["/services/consultation", "/contact"],
  ["/solution", "/services/technology-software"],
  ["/company", "/about"],
];

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Content-Security-Policy", value: [
    "default-src 'self'", "img-src 'self' data: blob:", "media-src 'self' blob:", "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'", "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
    "connect-src 'self' https://api.frankfurter.dev", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'",
  ].join("; ") },
];

const noStoreHeaders = [
  { key: "Cache-Control", value: "no-store, private, max-age=0" },
];

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["mongoose"],
  images: { dangerouslyAllowSVG: true, contentDispositionType: "attachment", contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;" },
  async redirects() { return LEGACY.map(([source, destination]) => ({ source, destination, permanent: true })); },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/api/v1/admin/:path*", headers: noStoreHeaders },
      { source: "/api/v1/leads", headers: noStoreHeaders },
      { source: "/api/v1/quotes", headers: noStoreHeaders },
      { source: "/api/v1/health", headers: noStoreHeaders },
      { source: "/api/v1/core/ask", headers: noStoreHeaders },
      { source: "/api/v1/core/chat", headers: noStoreHeaders },
    ];
  },
};
export default config;
