import "server-only";
import crypto from "node:crypto";
import type { Lang } from "@/features/core/lib/nlu";

/** Server-side neural speech. The key never leaves the server; the browser receives only audio. */
export interface TtsProvider { name: string; synthesize(text: string, lang: Lang): Promise<ArrayBuffer> }

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export function azureTts(o: { key: string; region: string; voiceEn: string; voiceHi: string; timeoutMs?: number; fetchImpl?: typeof fetch }): TtsProvider {
  const f = o.fetchImpl ?? fetch;
  return {
    name: "azure",
    async synthesize(text, lang) {
      // Hinglish is written in Roman script, which the Indian-English voice reads naturally.
      const voice = lang === "hi" ? o.voiceHi : o.voiceEn, locale = voice.slice(0, 5);
      const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${locale}"><voice name="${voice}">${esc(text)}</voice></speak>`;
      const r = await f(`https://${o.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: "POST", signal: AbortSignal.timeout(o.timeoutMs ?? 10000),
        headers: { "Ocp-Apim-Subscription-Key": o.key, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3", "User-Agent": "nexcore-core" },
        body: ssml,
      });
      if (!r.ok) throw new Error(`tts_${r.status}`);
      return r.arrayBuffer();
    },
  };
}

export class TtsQuotaError extends Error {
  readonly reason: "unavailable" | "exhausted";
  constructor(reason: "unavailable" | "exhausted") {
    super(`TTS quota ${reason}`);
    this.name = "TtsQuotaError";
    this.reason = reason;
  }
}

/**
 * Wraps a TTS provider with an atomic quota check/reservation hook on cache misses.
 * Because `cached(withQuota(azure, ...))` checks the cache first, repeated lines cost nothing.
 */
export function withQuota(
  inner: TtsProvider,
  acquire: (text: string, lang: Lang) => Promise<{ settle: (succeeded: boolean) => Promise<void> }>,
): TtsProvider {
  return {
    name: inner.name,
    async synthesize(text, lang) {
      const lease = await acquire(text, lang);
      let ok = false;
      try {
        const audio = await inner.synthesize(text, lang);
        ok = true;
        return audio;
      } finally {
        await lease.settle(ok);
      }
    },
  };
}

/** Small in-memory cache so repeats ("dobara bolo") and common lines don't cost a second call. */
export function cached(p: TtsProvider, max = 200): TtsProvider {
  const m = new Map<string, ArrayBuffer>();
  return { name: p.name, async synthesize(text, lang) {
    const k = crypto.createHash("sha256").update(lang + "\u0000" + text).digest("hex");
    const hit = m.get(k); if (hit) { m.delete(k); m.set(k, hit); return hit; }
    const a = await p.synthesize(text, lang);
    m.set(k, a); if (m.size > max) m.delete(m.keys().next().value!);
    return a;
  } };
}
