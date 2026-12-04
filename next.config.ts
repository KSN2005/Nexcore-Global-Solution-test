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

const turnstileConfigured = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
const scriptSources = [
  "'self'",
  "'unsafe-inline'",
  ...(process.env.NODE_ENV === "development" ? ["'unsafe-eval'"] : []),
  ...(turnstileConfigured ? ["https://challenges.cloudflare.com"] : []),
].join(" ");
const frameSources = turnstileConfigured ? "https://challenges.cloudflare.com" : "'none'";

const strictReportOnlyCsp = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  `script-src 'self'${turnstileConfigured ? " https://challenges.cloudflare.com" : ""}`,
  "connect-src 'self' https://api.frankfurter.dev",
  `frame-src ${frameSources}`,
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Content-Security-Policy", value: [
    "default-src 'self'", "img-src 'self' data: blob:", "media-src 'self' blob:", "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'", `script-src ${scriptSources}`,
    "connect-src 'self' https://api.frankfurter.dev", `frame-src ${frameSources}`, "object-src 'none'",
    "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'",
  ].join("; ") },
  { key: "Content-Security-Policy-Report-Only", value: strictReportOnlyCsp },
];

const noStoreHeaders = [
  { key: "Cache-Control", value: "no-store, private, max-age=0" },
];

const config: NextConfig = {
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  serverExternalPackages: ["mongoose"],
  images: { dangerouslyAllowSVG: true, contentDispositionType: "attachment", contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;" },
  async redirects() { return LEGACY.map(([source, destination]) => ({ source, destination, permanent: true })); },
  async headers() {
    const preview = process.env.APP_ENV === "staging" || process.env.VERCEL_ENV === "preview" || process.env.CONTEXT === "deploy-preview";
    const baseHeaders = preview ? [...securityHeaders, { key: "X-Robots-Tag", value: "noindex, nofollow" }] : securityHeaders;
    return [
      { source: "/:path*", headers: baseHeaders },
      { source: "/api/v1/admin/:path*", headers: noStoreHeaders },
      { source: "/api/v1/leads", headers: noStoreHeaders },
      { source: "/api/v1/quotes", headers: noStoreHeaders },
      { source: "/api/v1/health", headers: noStoreHeaders },
      { source: "/api/v1/core/ask", headers: noStoreHeaders },
      { source: "/api/v1/core/chat", headers: noStoreHeaders },
      { source: "/api/v1/core/tts", headers: noStoreHeaders },
    ];
  },
};
export default config;
