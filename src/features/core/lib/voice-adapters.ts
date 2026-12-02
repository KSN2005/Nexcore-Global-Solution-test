/**
 * Browser adapters for VoiceSession: continuous Web Speech recognition and sentence-by-sentence
 * speechSynthesis. Raw audio never reaches Nexcore; the browser's own speech service handles it.
 */
import type { Stt, SttEvents, Tts } from "@/features/core/lib/voice-session";
import { SPEECH_LANG } from "./voice";
import { pickVoice } from "@/features/core/lib/speech";

type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null; onstart: (() => void) | null };

export function webStt(lang: () => string): Stt | null {
  const w = typeof window !== "undefined" ? (window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }) : {};
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!C) return null;
  let rec: Rec | null = null, ev: SttEvents | null = null;
  return {
    bind: (e) => { ev = e; },
    start: () => new Promise<void>((resolve, reject) => {
      const r = new C(); rec = r; let started = false;
      r.lang = lang(); r.continuous = true; r.interimResults = true;
      r.onstart = () => { started = true; resolve(); };
      r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) ev?.final(x[0].transcript); else ev?.partial(x[0].transcript); } };
      r.onerror = (e) => { const code = e.error === "not-allowed" || e.error === "service-not-allowed" ? "not_granted" : e.error; if (!started) reject({ code }); else if (code === "not_granted") ev?.ended("not_granted"); };
      r.onend = () => { if (rec === r) rec = null; if (started) ev?.ended(); };
      try { r.start(); } catch { reject({ code: "error" }); }
    }),
    stop: () => { const r = rec; rec = null; if (r) { r.onend = null; r.stop(); } },
  };
}

export function webTts(voiceName: () => string | undefined): Tts | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  return {
    overlapsListening: true, // browsers apply echo cancellation; the session also ignores its own words
    speak: (text, o) => new Promise<void>((resolve, reject) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = SPEECH_LANG[o.lang]; u.rate = o.rate;
      const v = pickVoice(speechSynthesis.getVoices(), u.lang, voiceName());
      if (v) { u.voice = v; u.lang = v.lang; }
      u.onend = () => resolve();
      u.onerror = (e) => (e.error === "interrupted" || e.error === "canceled" ? resolve() : reject({ code: e.error }));
      speechSynthesis.speak(u);
    }),
    stop: () => speechSynthesis.cancel(),
  };
}

/** Is the server's natural (neural) voice configured? Checked once per page. */
let neuralCheck: Promise<boolean> | null = null;
export function neuralAvailable(): Promise<boolean> {
  neuralCheck ??= fetch("/api/v1/core/tts").then((r) => r.json()).then((b) => !!b?.data?.enabled).catch(() => false);
  return neuralCheck;
}

/**
 * Natural female voice from the server (Azure neural voices: Neerja for English and Hinglish, Swara for Hindi).
 * Each line is fetched as audio; the next line is fetched while the current one plays. Any failure falls back
 * to the device voice for that line, so speech never stops because the network did.
 */
export function neuralTts(fallback: Tts | null): Tts {
  const cache = new Map<string, Promise<string>>();
  let audio: HTMLAudioElement | null = null, stopRequested = false;
  const key = (t: string, l: string) => `${l}\u0000${t}`;
  const load = (text: string, lang: string) => {
    const k = key(text, lang);
    let p = cache.get(k);
    if (!p) {
      p = fetch("/api/v1/core/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang }) })
        .then((r) => { if (!r.ok) throw { code: `http_${r.status}` }; return r.blob(); })
        .then((b) => URL.createObjectURL(b));
      p.catch(() => cache.delete(k));
      cache.set(k, p);
      if (cache.size > 40) { const [old, v] = cache.entries().next().value!; cache.delete(old); void v.then(URL.revokeObjectURL, () => {}); }
    }
    return p;
  };
  return {
    overlapsListening: true,
    prefetch: (text, o) => { void load(text, o.lang).catch(() => {}); },
    speak: async (text, o) => {
      stopRequested = false;
      let url: string;
      try { url = await load(text, o.lang); }
      catch { if (fallback && !stopRequested) return fallback.speak(text, o); throw { code: "network" }; }
      if (stopRequested) return;
      await new Promise<void>((resolve, reject) => {
        const a = new Audio(url); audio = a;
        a.playbackRate = o.rate; a.preservesPitch = true;
        a.onended = () => { audio = null; resolve(); };
        a.onpause = () => { if (a.ended) return; audio = null; resolve(); }; // stopped or interrupted
        a.onerror = () => { audio = null; reject({ code: "playback" }); };
        a.play().catch((e: Error) => { audio = null; if (e?.name === "AbortError") resolve(); else reject({ code: "autoplay" }); });
      });
    },
    stop: () => { stopRequested = true; audio?.pause(); audio = null; fallback?.stop(); },
  };
}
