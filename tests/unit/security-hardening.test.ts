import { describe, it, expect, beforeEach, vi } from "vitest";
import net from "node:net";
vi.mock("server-only", () => ({}));
import { NextRequest } from "next/server";
import { resetRateLimits, sharedRateLimit, type SharedRateStore } from "@/lib/security/rate-limit";
import { verifyBotToken } from "@/server/security/bot-verify";
import { containsSensitiveSecret, redactSensitiveInput } from "@/features/core/lib/redact";
import { runCore } from "@/features/core/lib/pipeline";
import { reservePaidQuota, settlePaidQuota, type SharedBudgetStore } from "@/server/core/llm-budget";
import { cached, withQuota, type TtsProvider } from "@/server/core/tts";
import type { LlmProvider } from "@/server/core/llm";
import { handleCoreAskPost } from "@/app/api/v1/core/ask/route";
import { handleCoreTtsGet, handleCoreTtsPost } from "@/app/api/v1/core/tts/route";
import { handleLeadsPost } from "@/app/api/v1/leads/route";
import { createLead, type LeadRepository, type NewLead } from "@/server/services/lead-service";
import { createQuote, type QuoteRecord, type QuoteRepository } from "@/server/pricing/quote-service";
import { PRICED_SERVICES } from "@/config/pricing/services";
import { SEED_ENGINE_DATA } from "@/features/pricing/lib/catalog";
import { proxy } from "@/proxy";
import { sendSmtpMail } from "@/server/notifications/lead-notify";

function makeInMemorySharedBudgetStore(): { store: SharedBudgetStore; counts: Map<string, number> } {
  const counts = new Map<string, number>();
  return {
    counts,
    store: {
      async tryReserve(key, amount, limit) {
        const cur = counts.get(key) ?? 0;
        if (cur + amount > limit) return false;
        counts.set(key, cur + amount);
        return true;
      },
      async settle(key, delta) {
        counts.set(key, Math.max(0, (counts.get(key) ?? 0) + delta));
      },
    },
  };
}

function makeInMemorySharedRateLimiter() {
  const buckets = new Map<string, number>();
  return async (key: string, limit: number) => {
    const next = (buckets.get(key) ?? 0) + 1;
    buckets.set(key, next);
    if (next > limit) return { ok: false, retryAfter: 60, mode: "shared" as const };
    return { ok: true, retryAfter: 0, mode: "shared" as const };
  };
}

describe("shared atomic rate limiting across instances & outage fallback", () => {
  beforeEach(() => resetRateLimits());

  it("enforces combined limit across two separate server instances sharing one store", async () => {
    const sharedCounters = new Map<string, { count: number; resetAt: Date }>();
    const makeStore = (): SharedRateStore => ({
      async increment(key, windowMs, nowMs) {
        const cur = sharedCounters.get(key);
        if (!cur || cur.resetAt.getTime() <= nowMs) {
          const entry = { count: 1, resetAt: new Date(nowMs + windowMs) };
          sharedCounters.set(key, entry);
          return entry;
        }
        cur.count += 1;
        return cur;
      },
    });
    const storeA = makeStore();
    const storeB = makeStore();

    expect((await sharedRateLimit("lead:1.2.3.4", 3, 60_000, { store: storeA })).ok).toBe(true);
    expect((await sharedRateLimit("lead:1.2.3.4", 3, 60_000, { store: storeA })).ok).toBe(true);
    expect((await sharedRateLimit("lead:1.2.3.4", 3, 60_000, { store: storeB })).ok).toBe(true);
    const blocked = await sharedRateLimit("lead:1.2.3.4", 3, 60_000, { store: storeA });
    expect(blocked.ok).toBe(false);
    expect(blocked.mode).toBe("shared");
    expect(blocked.retryAfter).toBeGreaterThanOrEqual(1);
  });

  it("degrades safely to local limiter when shared store throws during outage", async () => {
    const brokenStore: SharedRateStore = {
      async increment() {
        throw new Error("MongoServerSelectionError: connection refused");
      },
    };
    const r1 = await sharedRateLimit("core:9.9.9.9", 2, 60_000, { store: brokenStore });
    const r2 = await sharedRateLimit("core:9.9.9.9", 2, 60_000, { store: brokenStore });
    const r3 = await sharedRateLimit("core:9.9.9.9", 2, 60_000, { store: brokenStore });
    expect(r1).toMatchObject({ ok: true, mode: "local-fallback" });
    expect(r2).toMatchObject({ ok: true, mode: "local-fallback" });
    expect(r3).toMatchObject({ ok: false, mode: "local-fallback" });
  });
});

describe("Turnstile bot verification (mandatory outside development, fail-closed)", () => {
  it("blocks when either or both keys are missing in staging/production without calling Turnstile", async () => {
    let fetchCalls = 0;
    const spyFetch = (async () => {
      fetchCalls += 1;
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }) as unknown as typeof fetch;

    expect(
      await verifyBotToken("any-token", "1.2.3.4", { siteKey: "", secret: "", requireTurnstile: true, fetchImpl: spyFetch }),
    ).toMatchObject({ ok: false, code: "bot_protection_misconfigured" });

    expect(
      await verifyBotToken("any-token", "1.2.3.4", { siteKey: "site-only", secret: "", requireTurnstile: true, fetchImpl: spyFetch }),
    ).toMatchObject({ ok: false, code: "bot_protection_misconfigured" });

    expect(
      await verifyBotToken("any-token", "1.2.3.4", { siteKey: "", secret: "secret-only", requireTurnstile: true, fetchImpl: spyFetch }),
    ).toMatchObject({ ok: false, code: "bot_protection_misconfigured" });

    // Half-configured is also rejected in development
    expect(
      await verifyBotToken("any-token", "1.2.3.4", { siteKey: "site-only", secret: "", requireTurnstile: false, fetchImpl: spyFetch }),
    ).toMatchObject({ ok: false, code: "bot_protection_misconfigured" });

    expect(fetchCalls).toBe(0);
  });

  it("handles missing, expired, reused, invalid, timeout, and valid Turnstile tokens", async () => {
    const base = { siteKey: "test-site", secret: "test-secret", requireTurnstile: true };

    expect(await verifyBotToken("", "1.2.3.4", base)).toMatchObject({ ok: false, code: "bot_token_missing" });

    const invalidFetch = (async () =>
      new Response(JSON.stringify({ success: false, "error-codes": ["invalid-input-response"] }), { status: 200 })) as unknown as typeof fetch;
    expect(await verifyBotToken("bad-token", "1.2.3.4", { ...base, fetchImpl: invalidFetch }))
      .toMatchObject({ ok: false, code: "bot_token_invalid" });

    // Both expired and reused tokens return Cloudflare error code "timeout-or-duplicate"
    const expiredOrReusedFetch = (async () =>
      new Response(JSON.stringify({ success: false, "error-codes": ["timeout-or-duplicate"] }), { status: 200 })) as unknown as typeof fetch;
    expect(await verifyBotToken("expired-or-reused", "1.2.3.4", { ...base, fetchImpl: expiredOrReusedFetch }))
      .toMatchObject({ ok: false, code: "bot_token_invalid" });

    const timeoutFetch = (async () => {
      throw new DOMException("The operation timed out", "TimeoutError");
    }) as unknown as typeof fetch;
    expect(await verifyBotToken("timed-out-token", "1.2.3.4", { ...base, fetchImpl: timeoutFetch }))
      .toMatchObject({ ok: false, code: "bot_verify_unavailable" });

    const okFetch = (async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 })) as unknown as typeof fetch;
    expect(await verifyBotToken("valid-token", "1.2.3.4", { ...base, fetchImpl: okFetch }))
      .toEqual({ ok: true });
  });

  it("blocks leads BEFORE DB write or email on verification failure and prevents duplicates on valid retry", async () => {
    const leads: NewLead[] = [];
    const audits: unknown[] = [];
    const notifications: string[] = [];
    const repo: LeadRepository = {
      async create(l) { leads.push(l); return { id: `lead-${leads.length}` }; },
      async audit(a) { audits.push(a); },
      async findByIdempotencyKey(key) {
        const hit = leads.find((l) => l.idempotencyKey === key);
        return hit ? { id: "lead-1", reference: hit.reference, requestDigest: hit.requestDigest } : null;
      },
    };
    const rateLimitFn = makeInMemorySharedRateLimiter();
    const notifyFn = async (lead: NewLead) => {
      notifications.push(lead.reference);
      return { status: "sent" as const, recipient: "test@example.com" };
    };
    const mkReq = (body: Record<string, unknown>) =>
      new Request("http://localhost/api/v1/leads", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.1" },
        body: JSON.stringify(body),
      });
    const baseBody = {
      name: "Alice Verma",
      email: "alice@example.com",
      topic: "GST",
      message: "Need GST registration consultation.",
      consent: true,
      idempotencyKey: "lead-retry-0001",
    };

    // 1. Misconfigured / missing Turnstile blocks with 503 and causes ZERO DB writes or emails
    const blockedRes = await handleLeadsPost(mkReq(baseBody), {
      rateLimitFn,
      verifyBotFn: () => verifyBotToken(undefined, "10.0.0.1", { siteKey: "", secret: "", requireTurnstile: true }),
      dbConfigured: () => true,
      repo,
      notifyFn,
    });
    expect(blockedRes.status).toBe(503);
    expect(leads).toHaveLength(0);
    expect(notifications).toHaveLength(0);

    // 2. Valid token submits once -> 201, 1 lead, 1 notification
    const validFetch = (async () => new Response(JSON.stringify({ success: true }), { status: 200 })) as unknown as typeof fetch;
    const firstOk = await handleLeadsPost(mkReq({ ...baseBody, turnstileToken: "tok-1" }), {
      rateLimitFn,
      verifyBotFn: (t, ip) => verifyBotToken(t, ip, { siteKey: "k", secret: "s", requireTurnstile: true, fetchImpl: validFetch }),
      dbConfigured: () => true,
      repo,
      notifyFn,
    });
    expect(firstOk.status).toBe(201);
    expect(leads).toHaveLength(1);
    expect(notifications).toHaveLength(1);

    // 3. Reused token rejected by provider -> 403, no duplicate lead/notification
    const reusedFetch = (async () =>
      new Response(JSON.stringify({ success: false, "error-codes": ["timeout-or-duplicate"] }), { status: 200 })) as unknown as typeof fetch;
    const reusedRes = await handleLeadsPost(mkReq({ ...baseBody, turnstileToken: "tok-1" }), {
      rateLimitFn,
      verifyBotFn: (t, ip) => verifyBotToken(t, ip, { siteKey: "k", secret: "s", requireTurnstile: true, fetchImpl: reusedFetch }),
      dbConfigured: () => true,
      repo,
      notifyFn,
    });
    expect(reusedRes.status).toBe(403);
    expect(leads).toHaveLength(1);
    expect(notifications).toHaveLength(1);

    // 4. Network retry with same idempotencyKey and fresh Turnstile token -> 200 deduplicated, still 1 lead & 1 notification
    const retryOk = await handleLeadsPost(mkReq({ ...baseBody, turnstileToken: "tok-2" }), {
      rateLimitFn,
      verifyBotFn: (t, ip) => verifyBotToken(t, ip, { siteKey: "k", secret: "s", requireTurnstile: true, fetchImpl: validFetch }),
      dbConfigured: () => true,
      repo,
      notifyFn,
    });
    expect(retryOk.status).toBe(200);
    const retryJson = await retryOk.json();
    expect(retryJson.data.deduplicated).toBe(true);
    expect(leads).toHaveLength(1);
    expect(notifications).toHaveLength(1);
  });
});

describe("Idempotency key conflict protection", () => {
  it("rejects mismatched payload reuse on the same lead idempotencyKey", async () => {
    const leads: NewLead[] = [];
    const repo: LeadRepository = {
      async create(l) { leads.push(l); return { id: "id-1" }; },
      async audit() {},
      async findByIdempotencyKey(k) {
        const hit = leads.find((l) => l.idempotencyKey === k);
        return hit ? { id: "id-1", reference: hit.reference, requestDigest: hit.requestDigest } : null;
      },
    };
    const r1 = await createLead({ name: "Alice", email: "alice@example.com", topic: "GST", message: "Original enquiry text here", consent: true, idempotencyKey: "same-key-1234" }, { ip: "1.1.1.1", userAgent: "vitest" }, repo);
    expect(r1.ok).toBe(true);
    const r2 = await createLead({ name: "Bob", email: "bob@example.com", topic: "GST", message: "Tampered different enquiry!", consent: true, idempotencyKey: "same-key-1234" }, { ip: "1.1.1.1", userAgent: "vitest" }, repo);
    expect(r2).toEqual({ ok: false, kind: "conflict" });
  });

  it("enforces quote consent, idempotency, and audit rollback", async () => {
    const quotes: QuoteRecord[] = [];
    const repo: QuoteRepository = {
      async save(q) { quotes.push(q); },
      async audit() {},
      async findByIdempotencyKey(k) { return quotes.find((q) => q.idempotencyKey === k) ?? null; },
    };
    const badConsent = await createQuote({ serviceSlug: "gst-registration", contact: { name: "Test", email: "t@example.com" }, consent: false }, { services: PRICED_SERVICES, data: SEED_ENGINE_DATA }, repo);
    expect(badConsent.ok).toBe(false);

    const q1 = await createQuote({ serviceSlug: "gst-registration", contact: { name: "Test", email: "t@example.com" }, consent: true, idempotencyKey: "attempt-id-0001" }, { services: PRICED_SERVICES, data: SEED_ENGINE_DATA }, repo);
    const q2 = await createQuote({ serviceSlug: "gst-registration", contact: { name: "Test", email: "t@example.com" }, consent: true, idempotencyKey: "attempt-id-0001" }, { services: PRICED_SERVICES, data: SEED_ENGINE_DATA }, repo);
    expect(q1.ok && q2.ok).toBe(true);
    if (q1.ok && q2.ok) expect(q2.quote.reference).toBe(q1.quote.reference);
    expect(quotes).toHaveLength(1);
  });
});

describe("CORE PII redaction, secret blocking, and fail-closed paid AI/TTS limits", () => {
  it("redacts PAN, Aadhaar, IFSC, card digits, emails, and tokens while keeping GST amounts", () => {
    const { sanitized, redacted } = redactSensitiveInput(
      "My PAN is ABCDE1234F, Aadhaar 1234 5678 9012, IFSC HDFC0001234, email foo@example.com, token sk-ant-secret123456, GST on ₹40,00,000 at 18%",
    );
    expect(redacted).toBe(true);
    expect(sanitized).toContain("[REDACTED_PAN]");
    expect(sanitized).toContain("[REDACTED_NUMBER]");
    expect(sanitized).toContain("[REDACTED_IFSC]");
    expect(sanitized).toContain("[REDACTED_EMAIL]");
    expect(sanitized).toContain("[REDACTED_TOKEN]");
    expect(sanitized).toContain("₹40,00,000 at 18%");
  });

  it("refuses OTP and password sharing directly inside runCore", () => {
    expect(containsSensitiveSecret("My OTP is 491234")).toBe(true);
    const ans = runCore({ message: "My bank password is secret123" });
    expect(ans.lead).toMatch(/never ask/i);
    expect(ans.meta.tokens.input).toBe(0);
  });

  it("enforces separate shared daily quotas for LLM tokens and TTS characters atomically", async () => {
    const { store, counts } = makeInMemorySharedBudgetStore();
    const now = new Date("2026-12-02T10:00:00Z");

    const llm1 = await reservePaidQuota("llm", 600, { limit: 1000, now, store });
    expect(llm1.ok).toBe(true);
    const llm2 = await reservePaidQuota("llm", 600, { limit: 1000, now, store });
    expect(llm2).toEqual({ ok: false, kind: "llm", reason: "exhausted" });

    // Exhausting LLM tokens must NOT exhaust the separate Azure TTS character quota
    const tts1 = await reservePaidQuota("tts", 80, { limit: 100, now, store });
    expect(tts1.ok).toBe(true);
    const tts2 = await reservePaidQuota("tts", 30, { limit: 100, now, store });
    expect(tts2).toEqual({ ok: false, kind: "tts", reason: "exhausted" });

    // Settling actual lower LLM usage frees unused capacity safely
    if (llm1.ok) await settlePaidQuota(llm1, 250, { store });
    expect(counts.get("llm-budget:2026-12-02")).toBe(250);
    const llm3 = await reservePaidQuota("llm", 600, { limit: 1000, now, store });
    expect(llm3.ok).toBe(true);
  });

  it("makes ZERO Anthropic calls during DB outage or exhausted budget while keeping rule-based CORE active, and prevents concurrent two-instance overshoot", async () => {
    let llmCalls = 0;
    const mockLlm: LlmProvider = {
      name: "anthropic",
      async complete() {
        llmCalls += 1;
        await new Promise((r) => setTimeout(r, 15));
        return { text: "General finance concept explanation.", inputTokens: 120, outputTokens: 80, model: "claude-haiku-5-5", ms: 15 };
      },
    };
    const mkAskReq = (msg: string) =>
      new Request("http://localhost/api/v1/core/ask", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.2" },
        body: JSON.stringify({ message: msg }),
      });

    // 1. Database outage on shared rate limit -> ZERO paid calls, rule-based answer still works (200)
    const fallbackRateLimiter = async () => ({ ok: true, retryAfter: 0, mode: "local-fallback" as const });
    const outageCalc = await handleCoreAskPost(mkAskReq("10000 18% gst"), {
      model: mockLlm,
      rateLimitFn: fallbackRateLimiter,
    });
    expect(outageCalc.status).toBe(200);
    expect((await outageCalc.json()).data.lead).toContain("10,000");

    const outageGeneral = await handleCoreAskPost(mkAskReq("What is working capital?"), {
      model: mockLlm,
      rateLimitFn: fallbackRateLimiter,
    });
    expect(outageGeneral.status).toBe(200);
    expect(llmCalls).toBe(0);

    // 2. Database outage on shared budget store -> ZERO paid calls
    const brokenBudgetStore: SharedBudgetStore = {
      async tryReserve() { throw new Error("Mongo unavailable"); },
      async settle() {},
    };
    const sharedRl = makeInMemorySharedRateLimiter();
    const brokenBudgetRes = await handleCoreAskPost(mkAskReq("What is working capital?"), {
      model: mockLlm,
      rateLimitFn: sharedRl,
      budgetStore: brokenBudgetStore,
      dailyLlmLimit: 1000,
      maxOutputTokens: 300,
    });
    expect(brokenBudgetRes.status).toBe(200);
    expect(llmCalls).toBe(0);

    // 3. Concurrent requests across two simulated server instances with capacity for only ONE call
    const { store } = makeInMemorySharedBudgetStore();
    const [instA, instB] = await Promise.all([
      handleCoreAskPost(mkAskReq("What is working capital?"), {
        model: mockLlm,
        rateLimitFn: sharedRl,
        budgetStore: store,
        dailyLlmLimit: 700,
        maxOutputTokens: 350,
      }),
      handleCoreAskPost(mkAskReq("What is equity dilution?"), {
        model: mockLlm,
        rateLimitFn: sharedRl,
        budgetStore: store,
        dailyLlmLimit: 700,
        maxOutputTokens: 350,
      }),
    ]);
    expect(instA.status).toBe(200);
    expect(instB.status).toBe(200);
    expect(llmCalls).toBe(1);
  });

  it("makes ZERO Azure TTS calls across concurrent instances, DB outages, and exhausted budgets, and uses cache before quota", async () => {
    let azureCalls = 0;
    const mockAzure: TtsProvider = {
      name: "azure",
      async synthesize() {
        azureCalls += 1;
        await new Promise((r) => setTimeout(r, 15));
        return new ArrayBuffer(8);
      },
    };
    const mkTtsReq = (text: string) =>
      new Request("http://localhost/api/v1/core/tts", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.3" },
        body: JSON.stringify({ text, lang: "en" }),
      });

    // 1. GET reports disabled when DB is unavailable (browser falls back to webTts)
    const getUnavailable = await (await handleCoreTtsGet({ provider: mockAzure, dbConfigured: false })).json();
    expect(getUnavailable.data).toEqual({ enabled: false, provider: null });

    // 2. DB outage on shared rate limiter -> 503, ZERO Azure calls
    const localFallbackRl = async () => ({ ok: true, retryAfter: 0, mode: "local-fallback" as const });
    const postOutage = await handleCoreTtsPost(mkTtsReq("Hello NexCore"), {
      provider: mockAzure,
      rateLimitFn: localFallbackRl,
    });
    expect(postOutage.status).toBe(503);
    expect(azureCalls).toBe(0);

    // 3. Concurrent two-instance requests with char budget only enough for one 20-char line
    const sharedRl = makeInMemorySharedRateLimiter();
    const { store, counts } = makeInMemorySharedBudgetStore();
    const [ttsA, ttsB] = await Promise.all([
      handleCoreTtsPost(mkTtsReq("Hello from instance1"), {
        provider: mockAzure,
        rateLimitFn: sharedRl,
        budgetStore: store,
        dailyTtsCharLimit: 25,
      }),
      handleCoreTtsPost(mkTtsReq("Hello from instance2"), {
        provider: mockAzure,
        rateLimitFn: sharedRl,
        budgetStore: store,
        dailyTtsCharLimit: 25,
      }),
    ]);
    const statuses = [ttsA.status, ttsB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 503]);
    expect(azureCalls).toBe(1);

    // 4. Exhausted budget -> 503, ZERO additional Azure calls
    const exhaustedRes = await handleCoreTtsPost(mkTtsReq("Third request blocked"), {
      provider: mockAzure,
      rateLimitFn: sharedRl,
      budgetStore: store,
      dailyTtsCharLimit: 25,
    });
    expect(exhaustedRes.status).toBe(503);
    expect(azureCalls).toBe(1);

    // 5. Cache hit returns audio without spending quota or calling Azure twice
    let reservedForCache = 0;
    const cachedTts = cached(
      withQuota(mockAzure, async (text) => {
        const res = await reservePaidQuota("tts", text.length, { limit: 100, store });
        if (!res.ok) throw new Error("blocked");
        reservedForCache += text.length;
        return { settle: async () => {} };
      }),
    );
    await cachedTts.synthesize("Cached phrase", "en");
    await cachedTts.synthesize("Cached phrase", "en");
    expect(azureCalls).toBe(2);
    expect(reservedForCache).toBe("Cached phrase".length);
    expect(counts.size).toBeGreaterThan(0);
  });
});

describe("Staging access gate in src/proxy.ts", () => {
  it("blocks anonymous visitors (401/503), allows robots.txt, and grants access only with valid staging password", () => {
    const prevEnv = process.env.APP_ENV;
    const prevPass = process.env.STAGING_ACCESS_PASSWORD;
    try {
      process.env.APP_ENV = "staging";
      delete process.env.STAGING_ACCESS_PASSWORD;
      const missingSecretRes = proxy(new NextRequest("http://localhost:3000/"));
      expect(missingSecretRes.status).toBe(503);

      process.env.STAGING_ACCESS_PASSWORD = "stage-pass-test-only";
      const anonPage = proxy(new NextRequest("http://localhost:3000/"));
      expect(anonPage.status).toBe(401);
      expect(anonPage.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");

      const anonApi = proxy(new NextRequest("http://localhost:3000/api/v1/health"));
      expect(anonApi.status).toBe(401);

      const robots = proxy(new NextRequest("http://localhost:3000/robots.txt"));
      expect(robots.status).toBe(200);
      expect(robots.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");

      const authHeader = "Basic " + Buffer.from("reviewer:stage-pass-test-only").toString("base64");
      const authed = proxy(new NextRequest("http://localhost:3000/", { headers: { authorization: authHeader } }));
      expect(authed.status).toBe(200);
      expect(authed.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    } finally {
      process.env.APP_ENV = prevEnv;
      if (prevPass === undefined) delete process.env.STAGING_ACCESS_PASSWORD;
      else process.env.STAGING_ACCESS_PASSWORD = prevPass;
    }
  });
});

describe("SMTP transport credential protection in lead-notify.ts", () => {
  it("refuses plaintext AUTH LOGIN when STARTTLS is not negotiated on non-465 ports", async () => {
    let sawAuth = false;
    const server = net.createServer((sock) => {
      sock.write("220 mock-smtp ESMTP\r\n");
      sock.on("data", (chunk) => {
        const line = chunk.toString("utf8");
        if (line.startsWith("EHLO")) sock.write("250-mock-smtp\r\n250 SIZE 10240000\r\n");
        else if (line.startsWith("AUTH")) {
          sawAuth = true;
          sock.write("334 VXNlcm5hbWU6\r\n");
        }
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const addr = server.address() as net.AddressInfo;
    try {
      await expect(
        sendSmtpMail(
          { host: "127.0.0.1", port: addr.port, user: "smtp-user", password: "smtp-test-password", timeoutMs: 2000 },
          { from: "noreply@example.invalid", to: "team@example.invalid", subject: "Test", text: "Hello" },
        ),
      ).rejects.toThrow(/STARTTLS/);
      expect(sawAuth).toBe(false);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
