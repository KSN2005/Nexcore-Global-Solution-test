/**
 * Voice for CORE using the browser's Web Speech APIs. No audio is recorded or stored by
 * Nexcore; note that browsers may send audio to their own speech service (Chrome uses
 * Google's). Starting to listen always stops playback (interrupt-to-speak).
 */
import type { Lang } from "@/features/core/lib/nlu";
import { pickVoice, speechify, sentences, phrases } from "@/features/core/lib/speech";

type Rec = { lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number; start(): void; stop(): void; abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
type Env = { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec; speechSynthesis?: SpeechSynthesis; SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance };

export const RECOGNITION_LANG: Record<Lang, string> = { en: "en-IN", "hi-Latn": "en-IN", hi: "hi-IN" };
export const SPEECH_LANG: Record<Lang, string> = { en: "en-IN", "hi-Latn": "en-IN", hi: "hi-IN" };

export class VoiceController {
  private rec: Rec | null = null;
  private last: { text: string; lang: Lang; voiceName?: string; rate: number } | null = null;
  constructor(private env: Env = (typeof window !== "undefined" ? (window as unknown as Env) : {})) {}

  get canListen() { return !!(this.env.SpeechRecognition ?? this.env.webkitSpeechRecognition); }
  get canSpeak() { return !!(this.env.speechSynthesis && this.env.SpeechSynthesisUtterance); }
  get listening() { return !!this.rec; }
  get speaking() { return !!this.env.speechSynthesis?.speaking; }

  /** Interim text arrives as the user speaks; final text with the engine's confidence (0 when not reported). */
  listen(lang: Lang, on: { interim(t: string): void; final(t: string, confidence: number): void; error(code: string): void; end(): void }) {
    this.stopSpeaking();
    const C = this.env.SpeechRecognition ?? this.env.webkitSpeechRecognition;
    if (!C) { on.error("unsupported"); return; }
    this.stopListening();
    const r = new C();
    r.lang = RECOGNITION_LANG[lang]; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    let finalText = "", conf = 0;
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) { finalText += res[0].transcript; conf = res[0].confidence || 0; } else interim += res[0].transcript;
      }
      on.interim((finalText + interim).trim());
    };
    r.onerror = (e) => on.error(e.error);
    r.onend = () => { this.rec = null; if (finalText.trim()) on.final(finalText.trim(), conf); on.end(); };
    this.rec = r;
    r.start();
  }
  stopListening() { if (this.rec) { this.rec.stop(); this.rec = null; } }

  voicesFor(lang: Lang) {
    const all = this.env.speechSynthesis?.getVoices() ?? [];
    const want = SPEECH_LANG[lang].toLowerCase();
    return all.filter((v) => v.lang.toLowerCase() === want || v.lang.toLowerCase().startsWith(want.slice(0, 2)));
  }
  speak(text: string, lang: Lang, voiceName?: string, rate = 1) {
    if (!this.canSpeak) return false;
    this.stopSpeaking();
    const v = pickVoice(this.env.speechSynthesis!.getVoices(), SPEECH_LANG[lang], voiceName);
    // Queue all phrases at once: the engine moves between them without a round trip.
    for (const part of phrases(sentences(speechify(text, lang)))) {
      const u = new this.env.SpeechSynthesisUtterance!(part);
      u.lang = v?.lang ?? SPEECH_LANG[lang];
      u.rate = Math.min(1.5, Math.max(0.7, rate));
      if (v) u.voice = v;
      this.env.speechSynthesis!.speak(u);
    }
    this.last = { text, lang, voiceName, rate };
    return true;
  }
  stopSpeaking() { this.env.speechSynthesis?.cancel(); }
  replay() { return this.last ? this.speak(this.last.text, this.last.lang, this.last.voiceName, this.last.rate) : false; }
}
