import { z } from "zod";
import { env } from "@/config/env";
import { isDatabaseConfigured } from "@/server/db/mongodb";
import { azureTts, cached, withQuota, TtsQuotaError, type TtsProvider } from "@/server/core/tts";
import { reservePaidQuota, settlePaidQuota, type SharedBudgetStore } from "@/server/core/llm-budget";
import { sharedRateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail, parseJsonBody } from "@/lib/utils/api";

export const runtime = "nodejs";
let cachedProvider: TtsProvider | null | undefined;

function buildDefaultTts(): TtsProvider | null {
  if (cachedProvider !== undefined) return cachedProvider;
  if (env.CORE_TTS_PROVIDER !== "azure" || !env.AZURE_SPEECH_KEY) {
    cachedProvider = null;
    return cachedProvider;
  }
  const raw = azureTts({
    key: env.AZURE_SPEECH_KEY,
    region: env.AZURE_SPEECH_REGION,
    voiceEn: env.CORE_TTS_VOICE_EN,
    voiceHi: env.CORE_TTS_VOICE_HI,
  });
  cachedProvider = cached(
    withQuota(raw, async (text) => {
      const quota = await reservePaidQuota("tts", text.length);
      if (!quota.ok) throw new TtsQuotaError(quota.reason);
      return {
        settle: async (succeeded) => {
          if (!succeeded) await settlePaidQuota(quota, 0);
        },
      };
    }),
  );
  return cachedProvider;
}

export interface CoreTtsDeps {
  provider?: TtsProvider | null;
  dbConfigured?: boolean;
  rateLimitFn?: typeof sharedRateLimit;
  budgetStore?: SharedBudgetStore;
  dailyTtsCharLimit?: number;
}

/** Is a natural voice configured and backed by shared limits? Browser speech falls back when false. */
export async function handleCoreTtsGet(deps?: Pick<CoreTtsDeps, "provider" | "dbConfigured">) {
  const dbReady = deps && "dbConfigured" in deps ? Boolean(deps.dbConfigured) : isDatabaseConfigured();
  const p = deps && "provider" in deps ? (deps.provider ?? null) : buildDefaultTts();
  const enabled = Boolean(p) && dbReady;
  return ok({ enabled, provider: enabled ? p!.name : null });
}

export async function GET() {
  return handleCoreTtsGet();
}

const Body = z.object({ text: z.string().trim().min(1).max(1200), lang: z.enum(["en", "hi-Latn", "hi"]) });

export async function handleCoreTtsPost(req: Request, deps?: CoreTtsDeps) {
  const customProvider = deps && "provider" in deps ? deps.provider : undefined;
  let p = customProvider !== undefined ? customProvider : buildDefaultTts();
  if (!p) return fail("tts_disabled", "Natural voice isn't configured.", 503);

  if (customProvider && deps?.budgetStore) {
    const inner = customProvider;
    const store = deps.budgetStore;
    const charLimit = deps.dailyTtsCharLimit ?? env.CORE_DAILY_TTS_BUDGET_CHARS;
    p = withQuota(inner, async (text) => {
      const quota = await reservePaidQuota("tts", text.length, { limit: charLimit, store });
      if (!quota.ok) throw new TtsQuotaError(quota.reason);
      return {
        settle: async (succeeded) => {
          if (!succeeded) await settlePaidQuota(quota, 0, { store });
        },
      };
    });
  }

  const rl = await (deps?.rateLimitFn ?? sharedRateLimit)(`tts:${clientKey(req)}`, 60);
  if (!rl.ok) return fail("rate_limited", "Too many voice requests. Please wait a minute.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  // Refuse paid TTS calls when shared rate limits cannot be verified against MongoDB.
  if (rl.mode !== "shared") {
    return fail("tts_unavailable", "Natural voice is unavailable right now; device voice can still be used.", 503);
  }
  if (!req.headers.get("content-type")?.includes("application/json")) return fail("bad_request", "Send JSON.", 415);
  const raw = await parseJsonBody(req, 8_192);
  if (!raw.ok) {
    return raw.kind === "too_large"
      ? fail("payload_too_large", "The request body is too large.", 413)
      : fail("bad_request", "The request body is not valid JSON.", 400);
  }
  const b = Body.safeParse(raw.data);
  if (!b.success) return fail("validation", "Send { text, lang }.", 422);
  try {
    const audio = await p.synthesize(b.data.text, b.data.lang);
    return new Response(audio, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof TtsQuotaError) {
      return fail(
        "tts_quota_unavailable",
        "Natural voice is temporarily unavailable; device voice can still be used.",
        503,
      );
    }
    console.warn("core.tts", { error: (e as Error).message });
    return fail("tts_failed", "The natural voice is unavailable right now.", 502);
  }
}

export async function POST(req: Request) {
  return handleCoreTtsPost(req);
}
