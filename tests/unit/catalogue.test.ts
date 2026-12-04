import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { DIVISIONS, allServices, COUNTRY_PAGES } from "@/config/catalogue";
import { INDUSTRIES } from "@/config/content";
import { rateLimit, resetRateLimits } from "@/lib/security/rate-limit";
import nextConfig from "../../next.config";

const services = allServices();
const slugs = new Set(services.map((s) => s.slug));

describe("catalogue", () => {
  it("has the six divisions from the brief", () => {
    expect(DIVISIONS.map((d) => d.slug)).toEqual(["finance-accounting-compliance", "international-accounting", "technology-software",
      "branding-printing", "artificial-intelligence", "business-software"]);
  });
  it("excludes retired Virtual CFO service from Finance, Accounting and Compliance", () => {
    expect(slugs.has("virtual-cfo")).toBe(false);
    expect(services.some((s) => /virtual cfo/i.test(s.name))).toBe(false);
  });
  it("has unique, URL-safe slugs", () => {
    expect(slugs.size).toBe(services.length);
    for (const s of services) expect(s.slug).toMatch(/^[a-z0-9-]+$/);
  });
  it("gives every service a summary, documents and a process", () => {
    for (const s of services) {
      expect(s.summary.length, s.slug).toBeGreaterThan(10);
      expect(s.documents.length, s.slug).toBeGreaterThan(0);
      expect(s.process.length, s.slug).toBeGreaterThan(0);
    }
  });
  it("only links industries to services that exist", () => {
    for (const i of INDUSTRIES) for (const [d, s] of i.services) {
      expect(slugs.has(s), `${i.slug} → ${s}`).toBe(true);
      expect(services.find((x) => x.slug === s)?.division).toBe(d);
    }
  });
  it("marks countries without confirmed capability", () => {
    expect(COUNTRY_PAGES.filter((c) => c.status === "available").map((c) => c.slug)).toEqual(["india", "usa"]);
  });
  it("redirects every legacy URL to a page that exists", async () => {
    const redirects = await nextConfig.redirects!();
    for (const r of redirects) {
      const m = r.destination.match(/^\/services\/([^/]+)\/([^/]+)$/);
      if (m) expect(services.some((s) => s.division === m[1] && s.slug === m[2]), r.destination).toBe(true);
    }
    expect(redirects.length).toBeGreaterThanOrEqual(8);
  });
});

describe("rate limiter", () => {
  it("allows the limit then blocks with a retry time", () => {
    resetRateLimits();
    const results = Array.from({ length: 6 }, () => rateLimit("t:1", 5));
    expect(results.slice(0, 5).every((r) => r.ok)).toBe(true);
    expect(results[5].ok).toBe(false);
    expect(results[5].retryAfter).toBeGreaterThan(0);
  });
});
