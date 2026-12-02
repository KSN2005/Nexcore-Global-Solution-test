/**
 * Hands-free voice conversation for CORE. Provider-agnostic: speech-to-text and text-to-speech
 * come in as adapters (host dictation/voice in the preview, Web Speech on the website).
 * States: idle → listening → thinking → speaking → listening … ; paused (mic off); ended.
 * - End of turn: a turn is submitted once after `endOfTurnMs` of silence (short pauses allowed).
 * - Barge-in: user speech during playback stops it, clears the queue and keeps every word.
 * - Echo guard: text that matches what CORE just said is ignored, so CORE never answers itself.
 * - Commands (stop, mute, end, replay, speed, language…) are handled locally, without a model call.
 * Raw audio never reaches this code; adapters deliver text only.
 */
import { parseCommand, type Command } from "./commands";
import { sentences, speechify } from "./speech";
import type { Lang } from "./nlu";

export type SessionState = "idle" | "listening" | "thinking" | "speaking" | "paused" | "ended";
export type SttEvents = { partial(t: string): void; final(t: string): void; ended(reason?: string): void };
export interface Stt { start(): Promise<void>; stop(): void | Promise<void>; bind(e: SttEvents): void }
export interface Tts { speak(text: string, o: { lang: Lang; rate: number; voice?: string }): Promise<void>; stop(): void; /** Can the mic stay open while speaking (enables voice barge-in)? */ overlapsListening: boolean;
  /** Optional: start preparing the next line (e.g. fetch neural audio) while the current one plays. */ prefetch?(text: string, o: { lang: Lang; rate: number; voice?: string }): void }
export type Spoken = { speak: string; lang: Lang };
export type Hooks = {
  ask(text: string, meta: { voice: boolean }): Promise<Spoken | null>;
  command(c: Command, s: VoiceSession): Promise<Spoken | null | void> | Spoken | null | void;
  onState(s: SessionState, info?: string): void;
  onTranscript(text: string, final: boolean): void;
};
type Clock = { now(): number; setTimeout(f: () => void, ms: number): unknown; clearTimeout(h: unknown): void };
const realClock: Clock = { now: () => Date.now(), setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (h) => clearTimeout(h as number) };

const words = (t: string) => t.toLowerCase().normalize("NFKC").match(/[\p{L}\p{N}]+/gu) ?? [];
/** Share of the heard words that appear in what CORE recently said. */
export function echoScore(heard: string, said: string) {
  const w = words(heard); if (!w.length) return 0;
  const s = new Set(words(said));
  return w.filter((x) => s.has(x)).length / w.length;
}

export class VoiceSession {
  state: SessionState = "idle";
  rate = 1; voice?: string; lang: Lang = "hi-Latn";
  endOfTurnMs = 1200;
  private buf = ""; private partial = ""; private timer: unknown = null;
  private queue: string[] = []; private playing = false; private token = 0;
  private lastSpoken: Spoken | null = null; private recentSaid = ""; private echoUntil = 0;
  /** Longest phrase handed to the speech engine at once (some engines cut off very long utterances). */
  phraseMax = 200;
  private lastSubmit = { text: "", at: 0 }; private pending: string | null = null;
  private micOn = false; private muted = false;

  constructor(private stt: Stt, private tts: Tts, private hooks: Hooks, private clock: Clock = realClock) {
    stt.bind({ partial: (t) => this.onPartial(t), final: (t) => this.onFinal(t), ended: (r) => this.onSttEnded(r) });
  }

  private set(s: SessionState, info?: string) { this.state = s; this.hooks.onState(s, info); }
  get active() { return this.state !== "idle" && this.state !== "ended"; }

  async start() {
    if (this.active) return;
    this.muted = false;
    this.set("listening");
    await this.openMic();
  }
  private async openMic() {
    if (this.micOn) return;
    try { this.micOn = true; await this.stt.start(); }
    catch (e) {
      this.micOn = false;
      const code = (e as { code?: string })?.code ?? (e as Error)?.message;
      this.set("paused", code === "not_granted" || code === "not-allowed" ? "mic-denied" : "mic-error");
    }
  }
  private closeMic() { if (this.micOn) { this.micOn = false; void this.stt.stop(); } }

  /** "Mic band karo": release the microphone; playback and typing still work. */
  mute() { this.muted = true; this.closeMic(); this.clearTurn(); if (this.active) this.set("paused", "muted"); }
  async resume() { this.muted = false; if (this.state === "ended" || this.state === "idle") return this.start(); this.set(this.playing ? "speaking" : "listening"); await this.openMic(); }
  /** End the session: release the mic, cancel playback and anything queued. */
  end() { this.muted = true; this.closeMic(); this.stopSpeaking(true); this.clearTurn(); this.pending = null; this.set("ended"); }
  stopSpeaking(silent = false) {
    this.token++; this.queue = []; this.playing = false; this.tts.stop();
    this.echoUntil = this.clock.now() + 800;
    if (!silent && this.active && this.state === "speaking") this.afterSpeech();
  }

  // ---------- speech in ----------
  private isEcho(t: string) {
    const recent = this.playing || this.clock.now() < this.echoUntil;
    return recent && echoScore(t, this.recentSaid) >= 0.6;
  }
  private onPartial(t: string) {
    if (!this.active || this.state === "paused" || this.isEcho(t)) return;
    if (this.playing) this.bargeIn();
    this.partial = t; this.hooks.onTranscript((this.buf + " " + t).trim(), false); this.arm();
  }
  private onFinal(t: string) {
    if (!this.active || this.state === "paused" || this.isEcho(t)) return;
    if (this.playing) this.bargeIn();
    const seg = t.trim();
    if (seg && this.buf.endsWith(seg)) { this.arm(); return; } // engine re-sent the same final segment
    this.buf = (this.buf + " " + seg).trim(); this.partial = "";
    this.hooks.onTranscript(this.buf, true); this.arm();
  }
  private onSttEnded(reason?: string) {
    this.micOn = false;
    if (this.buf || this.partial) this.endTurn();
    // Keep the session hands-free: reopen unless muted, ended, or the reply is playing without overlap.
    if (this.active && !this.muted && this.state !== "paused" && !(this.playing && !this.tts.overlapsListening) && reason !== "not_granted") void this.openMic();
  }
  private bargeIn() { this.token++; this.queue = []; this.playing = false; this.tts.stop(); this.set("listening", "interrupted"); }
  private arm() { if (this.timer) this.clock.clearTimeout(this.timer); this.timer = this.clock.setTimeout(() => this.endTurn(), this.endOfTurnMs); }
  private clearTurn() { if (this.timer) this.clock.clearTimeout(this.timer); this.timer = null; this.buf = ""; this.partial = ""; }
  private endTurn() {
    const text = (this.buf + " " + this.partial).trim();
    this.clearTurn();
    if (text) void this.submit(text, true);
  }

  /** Typed or corrected text in the middle of a session goes through the same path. */
  async submit(text: string, voice: boolean): Promise<void> {
    text = text.trim(); if (!text) return;
    const now = this.clock.now();
    if (text === this.lastSubmit.text && now - this.lastSubmit.at < 3000) return; // double submission
    this.lastSubmit = { text, at: now };
    if (this.state === "thinking") { this.pending = text; return; }
    const c = parseCommand(text);
    switch (c.cmd) {
      case "stop": this.stopSpeaking(); return;
      case "mute": this.mute(); return;
      case "end": this.end(); return;
      case "replay": return this.replay();
      case "rate": this.rate = Math.min(1.5, Math.max(0.7, +(this.rate + c.delta).toFixed(2))); return this.replay();
      case "correction": this.stopSpeaking(true); return this.submit(c.text, voice);
      case "none": break;
      default: {
        if (c.cmd === "lang") this.lang = c.lang;
        const r = await this.hooks.command(c, this);
        if (r) await this.say(r);
        return;
      }
    }
    if (this.playing) this.stopSpeaking(true);
    this.set("thinking");
    let r: Spoken | null = null;
    try { r = await this.hooks.ask(text, { voice }); } catch { r = null; }
    if (this.state === "ended") return;
    if (r) { this.lang = r.lang; await this.say(r); } else if (!this.playing) this.afterSpeech(); // streamed replies drive their own playback
    if (this.pending) { const p = this.pending; this.pending = null; await this.submit(p, true); }
  }

  // ---------- speech out ----------
  replay() { if (this.lastSpoken) return this.say(this.lastSpoken); }
  /** Speak a whole answer, sentence by sentence. */
  async say(s: Spoken) { this.lastSpoken = s; this.beginSpeech(); this.enqueue(...sentences(speechify(s.speak, s.lang))); await this.drain(); }
  /** Streaming: call begin(), then push verified sentences as they arrive, then await finish(). */
  beginSpeech() { this.token++; this.queue = []; this.playing = false; this.recentSaid = ""; }
  enqueue(...ss: string[]) { for (const x of ss) if (x.trim()) { this.queue.push(x); this.recentSaid += " " + x; } if (!this.playing) void this.drain(); }
  private async drain() {
    if (this.playing || !this.queue.length || !this.active) return;
    const my = ++this.token; this.playing = true;
    if (!this.tts.overlapsListening) this.closeMic();
    this.set("speaking");
    while (this.queue.length && my === this.token) {
      let line = this.queue.shift()!;
      // Speak waiting sentences together: fewer stops, smoother delivery.
      while (this.queue.length && line.length + 1 + this.queue[0].length <= this.phraseMax) line += " " + this.queue.shift()!;
      if (this.queue.length && this.tts.prefetch) {
        let next = this.queue[0]; for (let i = 1; i < this.queue.length && next.length + 1 + this.queue[i].length <= this.phraseMax; i++) next += " " + this.queue[i];
        this.tts.prefetch(next, { lang: this.lang, rate: this.rate, voice: this.voice });
      }
      try { await this.tts.speak(line, { lang: this.lang, rate: this.rate, voice: this.voice }); }
      catch (e) {
        if (my !== this.token) return; // stopped or interrupted
        this.queue = []; this.playing = false; this.echoUntil = this.clock.now() + 800;
        this.afterSpeech((e as { code?: string })?.code === "busy" ? "playback-busy" : "playback-error"); return;
      }
    }
    if (my !== this.token) return;
    this.playing = false; this.echoUntil = this.clock.now() + 1500;
    this.afterSpeech();
  }
  /** Back to listening (hands-free) unless the user muted the mic or ended the session. */
  private afterSpeech(info?: string) {
    if (!this.active) return;
    if (this.muted) { this.set("paused", info ?? "muted"); return; }
    this.set("listening", info); void this.openMic();
  }
}
