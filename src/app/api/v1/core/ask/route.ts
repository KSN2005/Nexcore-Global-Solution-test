import { z } from "zod";
import { runCore, repeatLast, draftEmail, type CoreAnswer, type CoreState } from "@/features/core/lib/pipeline";
import { coreReply } from "@/server/services/core-service";
import { searchServices } from "@/server/repositories/service-repository";
import { getPricing } from "@/server/pricing/pricing-repository";
import { rateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail, parseJsonBody } from "@/lib/utils/api";
import { env } from "@/config/env";
import { anthropicProvider, type LlmProvider } from "@/server/core/llm";
import { enhanceAnswer, explainGeneral } from "@/server/core/enhance";

let provider: LlmProvider | null | undefined;
function llm(): LlmProvider | null {
  if (provider !== undefined) return provider;
  provider = env.CORE_MODEL_PROVIDER === "anthropic" && env.ANTHROPIC_API_KEY
    ? anthropicProvider({ apiKey: env.ANTHROPIC_API_KEY, fast: env.CORE_MODEL_FAST, strong: env.CORE_MODEL_STRONG, maxTokens: env.CORE_MAX_OUTPUT_TOKENS, timeoutMs: env.CORE_TIMEOUT_MS })
    : null;
  return provider;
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

export async function POST(req: Request) {
  const rl = rateLimit(`core:${clientKey(req)}`, 30);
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
    const a: CoreAnswer = runCore({ ...p.data, state: p.data.state as never }, { pricing });
    const model = llm();
    if (a.kind !== "fallback") return ok(model ? await enhanceAnswer(a, p.data.message, model) : a);
    // Service questions: the existing catalogue router.
    const r = await coreReply(p.data.message, (t) => searchServices(t, { limit: 8 }), pricing);
    if (r.services.length || !model) {
      return ok({ ...a, kind: "fallback", lead: r.text, actions: r.services.slice(0, 4).map((s) => ({ label: s.name, href: `/services/${s.division}/${s.slug}` })), speak: r.text } satisfies CoreAnswer);
    }
    // No service matched: a general explanation from Claude, without figures, clearly labelled.
    const x = await explainGeneral(p.data.message, a.lang, model);
    if (!x) return ok({ ...a, kind: "fallback", lead: r.text, speak: r.text } satisfies CoreAnswer);
    console.info("core.model", { stage: "explain", model: x.model, inTok: x.inputTokens, outTok: x.outputTokens, ms: x.ms });
    return ok({ ...a, kind: "fallback", lead: x.text, speak: x.text,
      warnings: [a.lang === "en" ? "General explanation by Claude, not checked against official sources. Confirm figures and dates before acting." : "Yeh Claude ka general explanation hai, official sources se check nahi hua. Figures aur dates confirm karke hi aage badhein."],
      actions: [{ label: a.lang === "en" ? "Talk to an expert" : "Expert se baat karein", href: "/contact#enquire" }],
      meta: { ...a.meta, mode: "model-explanation", model: x.model, tokens: { input: x.inputTokens, output: x.outputTokens }, ms: { ...a.meta.ms, model: x.ms } } } satisfies CoreAnswer);
  } catch (e) {
    console.error("core.ask failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "CORE isn't available right now.", 503);
  }
}
