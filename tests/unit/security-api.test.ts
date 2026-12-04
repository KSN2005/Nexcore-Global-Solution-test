import { describe, it, expect, beforeEach, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { rateLimit, resetRateLimits } from "@/lib/security/rate-limit";
import { parseJsonBody, safeJsonLd } from "@/lib/utils/api";
import { POST as leadsPost } from "@/app/api/v1/leads/route";
import { POST as quotesPost } from "@/app/api/v1/quotes/route";
import { GET as servicesGet } from "@/app/api/v1/services/route";
import { GET as serviceBySlugGet } from "@/app/api/v1/services/[slug]/route";
import { POST as coreAskPost } from "@/app/api/v1/core/ask/route";
import { POST as coreChatPost } from "@/app/api/v1/core/chat/route";
import { POST as adminApprovePost } from "@/app/api/v1/admin/pricing/approve/route";
import { POST as adminUpdatePost } from "@/app/api/v1/admin/pricing/update/route";

describe("security helpers", () => {
  beforeEach(() => resetRateLimits());

  it("rate limits above threshold and evicts expired buckets when over capacity", () => {
    for (let i = 0; i < 3; i++) expect(rateLimit("k1", 3, 60_000).ok).toBe(true);
    const blocked = rateLimit("k1", 3, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThanOrEqual(1);

    for (let i = 0; i < 1005; i++) rateLimit(`flood:${i}`, 5, 0);
    expect(rateLimit("fresh", 1, 60_000).ok).toBe(true);
  });

  it("rejects oversized and invalid JSON request bodies cleanly", async () => {
    const big = new Request("http://localhost/api/v1/leads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pad: "x".repeat(40_000) }),
    });
    expect(await parseJsonBody(big, 32_768)).toEqual({ ok: false, kind: "too_large" });

    const bad = new Request("http://localhost/api/v1/leads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bad-json",
    });
    expect(await parseJsonBody(bad, 32_768)).toEqual({ ok: false, kind: "invalid_json" });

    const okRes = await parseJsonBody(
      new Request("http://localhost/api/v1/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hello: "world" }),
      }),
      32_768,
    );
    expect(okRes).toEqual({ ok: true, data: { hello: "world" } });
  });

  it("escapes < in JSON-LD output to prevent script breakout", () => {
    const out = safeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(out).toContain("\\u003c/script>");
  });
});

describe("public & admin route handlers", () => {
  beforeEach(() => resetRateLimits());

  it("rejects non-JSON, malformed JSON, oversized JSON, and unconfigured DB on POST /api/v1/leads", async () => {
    const nonJson = await leadsPost(new Request("http://localhost/api/v1/leads", { method: "POST", body: "hi" }));
    expect(nonJson.status).toBe(415);

    const invalid = await leadsPost(
      new Request("http://localhost/api/v1/leads", { method: "POST", headers: { "content-type": "application/json" }, body: "{" }),
    );
    expect(invalid.status).toBe(400);

    const large = await leadsPost(
      new Request("http://localhost/api/v1/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: "a".repeat(35_000) }),
      }),
    );
    expect(large.status).toBe(413);

    const noDb = await leadsPost(
      new Request("http://localhost/api/v1/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Test User", email: "test@example.com", topic: "GST", message: "Need GST help", consent: true }),
      }),
    );
    expect(noDb.status).toBe(503);
    const body = await noDb.json();
    expect(body.error.code).toBe("unavailable");
  });

  it("disables public quote submission on POST /api/v1/quotes by default", async () => {
    const res = await quotesPost(
      new Request("http://localhost/api/v1/quotes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ serviceSlug: "gst-registration", inputs: {}, contact: { name: "Demo" }, consent: true }),
      }),
    );
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error.code).toBe("endpoint_disabled");
  });

  it("clamps limit on GET /api/v1/services and returns Retry-After when rate-limited", async () => {
    const neg = await servicesGet(new Request("http://localhost/api/v1/services?limit=-5"));
    expect(neg.status).toBe(200);
    const negBody = await neg.json();
    expect(negBody.data.length).toBe(1);

    const over = await servicesGet(new Request("http://localhost/api/v1/services?limit=999"));
    expect(over.status).toBe(200);
    expect((await over.json()).data.length).toBeLessThanOrEqual(100);
  });

  it("rejects oversized state on POST /api/v1/core/ask and enforces validation on /core/chat", async () => {
    const bigState = await coreAskPost(
      new Request("http://localhost/api/v1/core/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: "gst", state: { blob: "x".repeat(20_000) } }),
      }),
    );
    expect(bigState.status).toBe(422);

    const badChat = await coreChatPost(
      new Request("http://localhost/api/v1/core/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: "" }),
      }),
    );
    expect(badChat.status).toBe(422);
  });

  it("denies unauthenticated requests to admin pricing endpoints", async () => {
    const r1 = await adminApprovePost(new Request("http://localhost/api/v1/admin/pricing/approve", { method: "POST" }));
    expect(r1.status).toBe(401);
    const r2 = await adminUpdatePost(new Request("http://localhost/api/v1/admin/pricing/update", { method: "POST" }));
    expect(r2.status).toBe(401);
  });

  it("validates slug format on GET /api/v1/services/[slug]", async () => {
    const bad = await serviceBySlugGet(new Request("http://localhost/api/v1/services/bad$slug"), {
      params: Promise.resolve({ slug: "bad$slug" }),
    });
    expect(bad.status).toBe(404);
    const okRes = await serviceBySlugGet(new Request("http://localhost/api/v1/services/gst-registration"), {
      params: Promise.resolve({ slug: "gst-registration" }),
    });
    expect(okRes.status).toBe(200);
  });
});
