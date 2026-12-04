import { z } from "zod";
import { runCore, repeatLast, draftEmail, type CoreAnswer, type CoreState } from "@/features/core/lib/pipeline";
import { containsSensitiveSecret, redactSensitiveInput } from "@/features/core/lib/redact";
import { coreReply } from "@/server/services/core-service";
import { searchServices } from "@/server/repositories/service-repository";
import { getPricing } from "@/server/pricing/pricing-repository";
import { sharedRateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail, parseJsonBody } from "@/lib/utils/api";
import { env } from "@/config/env";
import { anthropicProvider, type LlmProvider } from "@/server/core/llm";
import { enhanceAnswer, explainGeneral } from "@/server/core/enhance";
import { reservePaidQuota, settlePaidQuota, type SharedBudgetStore } from "@/server/core/llm-budget";

let cachedProvider: LlmProvider | null | undefined;
function defaultLlm(): LlmProvider | null {
  if (cachedProvider !== undefined) return cachedProvider;
  cachedProvider = env.CORE_MODEL_PROVIDER === "anthropic" && env.ANTHROPIC_API_KEY
    ? anthropicProvider({
        apiKey: env.ANTHROPIC_API_KEY,
        fast: env.CORE_MODEL_FAST,
        strong: env.CORE_MODEL_STRONG,
        maxTokens: env.CORE_MAX_OUTPUT_TOKENS,
        timeoutMs: env.CORE_TIMEOUT_MS,
      })
    : null;
  return cachedProvider;
}

export const runtime = "nodejs";
const Body = z.object({
  message: z.string().trim().max(2000).default(""),
  /** Voice-chat commands handled without a new calculation or model call. */
  op: z.enum(["ask", "repeat", "email"]).default("ask"),
  state: z.record(z.string(), z.unknown()).refine((s) => JSON.stringify(s).length <= 16_384, "State too large").optional(),
  lang: z.enum(["en", "hi-Latn", "hi"]).optional(),
  inputMode: z.enum(["text", "voice"]).optional(),
  asrConfidence: z.number().min(0).max(1).optional(),
});

export interface CoreAskDeps {
  model?: LlmProvider | null;
  rateLimitFn?: typeof sharedRateLimit;
  budgetStore?: SharedBudgetStore;
  dailyLlmLimit?: number;
  maxOutputTokens?: number;
}

export async function handleCoreAskPost(req: Request, deps?: CoreAskDeps) {
  const rl = await (deps?.rateLimitFn ?? sharedRateLimit)(`core:${clientKey(req)}`, 30);
  if (!rl.ok) return fail("rate_limited", "Too many messages. Please wait a minute.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  if (!req.headers.get("content-type")?.includes("application/json")) return fail("bad_request", "Send JSON.", 415);
  const raw = await parseJsonBody(req, 32_768);
  if (!raw.ok) {
    return raw.kind === "too_large"
      ? fail("payload_too_large", "The request body is too large.", 413)
      : fail("bad_request", "The request body is not valid JSON.", 400);
  }
  const p = Body.safeParse(raw.data);
  if (!p.success) return fail("validation", "Send { message }.", 422);
  const st = (p.data.state ?? {}) as CoreState;
  if (p.data.op === "email") {
    const d = draftEmail(st, p.data.lang ?? st.lang ?? "en");
    return d ? ok(d) : fail("nothing_to_draft", "Ask a question first; the draft summarises the last answer.", 409);
  }
  try {
    const pricing = await getPricing();
    if (p.data.op === "repeat") {
      const r = repeatLast(st, p.data.lang ?? "en", { pricing });
      return r ? ok(r) : fail("nothing_to_repeat", "There's no earlier answer to repeat.", 409);
    }
    if (!p.data.message) return fail("validation", "Send { message }.", 422);
    const { sanitized: cleanMsg, redacted } = redactSensitiveInput(p.data.message);
    if (containsSensitiveSecret(p.data.message)) {
      const blockedAnswer = runCore({ ...p.data, state: p.data.state as never }, { pricing });
      return ok(blockedAnswer);
    }
    const a: CoreAnswer = runCore({ ...p.data, message: cleanMsg, state: p.data.state as never }, { pricing });
    if (redacted) {
      a.warnings.unshift("Sensitive personal or financial identifiers (such as PAN, Aadhaar, card numbers, emails, or tokens) were removed before processing.");
    }

    const model = deps && "model" in deps ? (deps.model ?? null) : defaultLlm();
    // Never make paid provider calls unless shared rate limiting succeeded against MongoDB.
    const paidAllowed = Boolean(model) && rl.mode === "shared";
    const dailyLlmLimit = deps?.dailyLlmLimit ?? env.CORE_DAILY_LLM_BUDGET_TOKENS;
    const maxOutputTokens = deps?.maxOutputTokens ?? env.CORE_MAX_OUTPUT_TOKENS;

    if (a.kind !== "fallback") {
      const needsRewrite = a.kind === "gst_registration" || a.kind === "gst_late_fee";
      if (!paidAllowed || !needsRewrite) {
        return ok(a);
      }
      const reserveEstimate = Math.min(dailyLlmLimit, Math.ceil(cleanMsg.length / 3) + 350 + maxOutputTokens);
      const quota = await reservePaidQuota("llm", reserveEstimate, {
        limit: dailyLlmLimit,
        store: deps?.budgetStore,
      });
      if (!quota.ok) {
        return ok(a);
      }
      let actualUsed = 0;
      try {
        const out = await enhanceAnswer(a, cleanMsg, model!);
        actualUsed = (out.meta.tokens.input ?? 0) + (out.meta.tokens.output ?? 0);
        return ok(out);
      } finally {
        await settlePaidQuota(quota, actualUsed, { store: deps?.budgetStore });
      }
    }

    // Service questions: the deterministic catalogue router works without any paid provider.
    const r = await coreReply(cleanMsg, (t) => searchServices(t, { limit: 8 }), pricing);
    const fallbackReply = {
      ...a,
      kind: "fallback" as const,
      lead: r.text,
      actions: r.services.slice(0, 4).map((s) => ({ label: s.name, href: `/services/${s.division}/${s.slug}` })),
      speak: r.text,
    } satisfies CoreAnswer;

    if (r.services.length || !paidAllowed) {
      return ok(fallbackReply);
    }

    const explainReserve = Math.min(dailyLlmLimit, Math.ceil(cleanMsg.length / 3) + 200 + Math.min(350, maxOutputTokens));
    const quota = await reservePaidQuota("llm", explainReserve, {
      limit: dailyLlmLimit,
      store: deps?.budgetStore,
    });
    if (!quota.ok) {
      return ok({ ...a, kind: "fallback", lead: r.text, speak: r.text } satisfies CoreAnswer);
    }

    let actualUsed = 0;
    try {
      const x = await explainGeneral(cleanMsg, a.lang, model!);
      if (!x) return ok({ ...a, kind: "fallback", lead: r.text, speak: r.text } satisfies CoreAnswer);
      actualUsed = x.inputTokens + x.outputTokens;
      console.info("core.model", { stage: "explain", model: x.model, inTok: x.inputTokens, outTok: x.outputTokens, ms: x.ms });
      return ok({
        ...a,
        kind: "fallback",
        lead: x.text,
        speak: x.text,
        warnings: [
          a.lang === "en"
            ? "General explanation by Claude, not checked against official sources. Confirm figures and dates before acting."
            : "Yeh Claude ka general explanation hai, official sources se check nahi hua. Figures aur dates confirm karke hi aage badhein.",
        ],
        actions: [{ label: a.lang === "en" ? "Talk to an expert" : "Expert se baat karein", href: "/contact#enquire" }],
        meta: { ...a.meta, mode: "model-explanation", model: x.model, tokens: { input: x.inputTokens, output: x.outputTokens }, ms: { ...a.meta.ms, model: x.ms } },
      } satisfies CoreAnswer);
    } finally {
      await settlePaidQuota(quota, actualUsed, { store: deps?.budgetStore });
    }
  } catch (e) {
    console.error("core.ask failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "CORE isn't available right now.", 503);
  }
}

export async function POST(req: Request) {
  return handleCoreAskPost(req);
}
