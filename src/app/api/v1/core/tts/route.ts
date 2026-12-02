import { z } from "zod";
import { env } from "@/config/env";
import { azureTts, cached, type TtsProvider } from "@/server/core/tts";
import { rateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail, parseJsonBody } from "@/lib/utils/api";

export const runtime = "nodejs";
let provider: TtsProvider | null | undefined;
function tts(): TtsProvider | null {
  if (provider !== undefined) return provider;
  provider = env.CORE_TTS_PROVIDER === "azure" && env.AZURE_SPEECH_KEY
    ? cached(azureTts({ key: env.AZURE_SPEECH_KEY, region: env.AZURE_SPEECH_REGION, voiceEn: env.CORE_TTS_VOICE_EN, voiceHi: env.CORE_TTS_VOICE_HI }))
    : null;
  return provider;
}

/** Is a natural voice configured? The browser falls back to its own voice when not. */
export async function GET() { const p = tts(); return ok({ enabled: !!p, provider: p?.name ?? null }); }

const Body = z.object({ text: z.string().trim().min(1).max(1200), lang: z.enum(["en", "hi-Latn", "hi"]) });
export async function POST(req: Request) {
  const p = tts();
  if (!p) return fail("tts_disabled", "Natural voice isn't configured.", 503);
  const rl = rateLimit(`tts:${clientKey(req)}`, 60);
  if (!rl.ok) return fail("rate_limited", "Too many voice requests. Please wait a minute.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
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
    return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
  } catch (e) {
    console.warn("core.tts", { error: (e as Error).message });
    return fail("tts_failed", "The natural voice is unavailable right now.", 502);
  }
}
