"use client";
import Link from "next/link";
import { FormEvent, useEffect, useId, useRef, useState } from "react";
import { ArrowRight, ChevronDown, ChevronRight, Mic, MicOff, PhoneOff, Pencil, SendHorizontal, Settings, SlidersHorizontal, Square, Volume2 } from "lucide-react";
import type { CoreAnswer, CoreState } from "@/features/core/lib/pipeline";
import type { Lang } from "@/features/core/lib/nlu";
import { VoiceController, RECOGNITION_LANG } from "../lib/voice";
import { VoiceSession, type SessionState, type Spoken } from "@/features/core/lib/voice-session";
import type { Command } from "@/features/core/lib/commands";
import { webStt, webTts, neuralTts, neuralAvailable } from "../lib/voice-adapters";
import { CoreAvatar } from "./CoreAvatar";
import { CoreOrb } from "./CoreOrb";
import { phrases, sentences, speechify } from "@/features/core/lib/speech";

type Msg = { role: "user"; text: string; voice?: boolean } | { role: "core"; a: CoreAnswer } | { role: "error"; text: string }
  | { role: "note"; title: string; text: string; draft?: { subject: string; body: string } };
const STATE_TXT: Record<SessionState, string> = { idle: "", listening: "Listening…", thinking: "Thinking…", speaking: "Speaking. Just talk to interrupt.", paused: "Mic off. Tap Resume to talk again.", ended: "Voice chat ended." };
const INFO_TXT: Record<string, string> = { "mic-denied": "Microphone permission was denied. Allow it in the browser's address bar, then tap Resume, or type below.", "mic-error": "The microphone couldn't start. Tap Resume or type below.", interrupted: "Listening… (interrupted)", "playback-error": "Playback stopped. The answer is on screen; say “dobara bolo” to hear it again.", "playback-busy": "Couldn't play the answer. Say “dobara bolo”." };
const PAGE_SUGGESTED = [
  "When should I register for GST?",
  "What does GSTR-3B filing involve?",
  "How do I calculate GST from an inclusive price?",
] as const;
const WIDGET_TOPICS = [
  { label: "GST filing", send: "GST filing" },
  { label: "Company registration", send: "Company registration" },
] as const;
const HISTORY = "nexcore-core-v2";
const DOC_LABEL: Record<string, string> = { act: "Act", rule: "Rule", notification: "Notified", circular: "Circular", portal_advisory: "Portal advisory", proposed: "Proposed (not law)" };
const MODE_LABEL = { deterministic: "Rule-based · no AI model", "model-rephrased": "Worded by Claude · facts from official sources", "model-explanation": "Claude explanation · not source-checked" } as const;
const COMPACT_MODE_LABEL = { deterministic: "Rule-based", "model-rephrased": "Worded by Claude", "model-explanation": "Claude explanation" } as const;
const MODE_TIP = { deterministic: "Assembled from verified official passages and rules, without an AI model", "model-rephrased": "Claude only reworded verified statements; figures and citations were checked unchanged", "model-explanation": "General explanation by Claude without figures; confirm before acting" } as const;
const LANGS: { v: Lang | "auto"; l: string }[] = [{ v: "auto", l: "Auto" }, { v: "en", l: "English" }, { v: "hi-Latn", l: "Hinglish" }, { v: "hi", l: "हिन्दी" }];

function WaveformIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden className={className}>
      <path d="M2 7v2M5 4.5v7M8 2.5v11M11 4.5v7M14 7v2" />
    </svg>
  );
}

export function CoreChat({ initial, compact = false, demoMode = true }: { initial?: string; compact?: boolean; demoMode?: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [state, setState] = useState<CoreState>({});
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState<Lang | "auto">("auto");
  const [speakOn, setSpeakOn] = useState(true);
  const [voiceName, setVoiceName] = useState("");
  const [rate, setRate] = useState(1);
  const [voices, setVoices] = useState<{ name: string; lang: string }[]>([]);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const voice = useRef<VoiceController | null>(null);
  const asr = useRef<{ confidence: number } | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const settingsBtnRef = useRef<HTMLButtonElement>(null);
  const inputId = useId();
  const settingsId = useId();
  const langId = useId();
  const voiceId = useId();
  const sent = useRef<string | undefined>(undefined);
  const sess = useRef<VoiceSession | null>(null);
  const [vs, setVs] = useState<{ st: SessionState; info?: string }>({ st: "idle" });
  const live = useRef({ state, lang, voiceName, rate, last: null as CoreAnswer | null });
  live.current = { ...live.current, state, lang, voiceName, rate };

  useEffect(() => {
    voice.current = new VoiceController();
    const bye = () => sess.current?.end();
    const hide = () => { if (document.hidden && sess.current?.active && sess.current.state !== "paused") sess.current.mute(); };
    window.addEventListener("pagehide", bye); document.addEventListener("visibilitychange", hide);
    return () => { bye(); window.removeEventListener("pagehide", bye); document.removeEventListener("visibilitychange", hide); voice.current?.stopListening(); voice.current?.stopSpeaking(); };
  }, []);
  useEffect(() => {
    try { const p = JSON.parse(localStorage.getItem("nexcore-voicepack") || "null"); if (p) { setSpeakOn(p.on !== false); setVoiceName(p.voice ?? ""); setRate(p.rate ?? 1); } } catch {}
    const load = () => { const all = typeof speechSynthesis !== "undefined" ? speechSynthesis.getVoices() : []; setVoices(all.filter((v) => /^(en|hi)/i.test(v.lang)).map((v) => ({ name: v.name, lang: v.lang }))); };
    load();
    if (typeof speechSynthesis !== "undefined") speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => { if (typeof speechSynthesis !== "undefined") speechSynthesis.removeEventListener?.("voiceschanged", load); };
  }, []);
  useEffect(() => { try { localStorage.setItem("nexcore-voicepack", JSON.stringify({ on: speakOn, voice: voiceName, rate })); } catch {} }, [speakOn, voiceName, rate]);
  useEffect(() => { try { const h = sessionStorage.getItem(HISTORY); if (h) { const p = JSON.parse(h); setMsgs(p.msgs ?? []); setState(p.state ?? {}); } } catch {} }, []);
  useEffect(() => { try { sessionStorage.setItem(HISTORY, JSON.stringify({ msgs: msgs.slice(-30), state })); } catch {} end.current?.scrollIntoView({ block: "nearest" }); }, [msgs, state]);
  useEffect(() => { if (initial && sent.current !== initial) { sent.current = initial; void send(initial); } }, [initial]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!settingsOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSettingsOpen(false); };
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!settingsRef.current?.contains(target) && !settingsBtnRef.current?.contains(target)) setSettingsOpen(false);
    };
    window.addEventListener("keydown", onKey); document.addEventListener("mousedown", onDown);
    return () => { window.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, [settingsOpen]);

  async function api(body: Record<string, unknown>) {
    const L = live.current;
    const r = await fetch("/api/v1/core/ask", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: L.state, lang: L.lang === "auto" ? undefined : L.lang, ...body }) });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(b?.error?.message || "CORE couldn't answer."), { code: b?.error?.code });
    return b.data;
  }
  function show(a: CoreAnswer) { live.current.state = a.state; live.current.last = a; setState(a.state); setMsgs((x) => [...x, { role: "core", a }]); }
  const offline = (e: unknown) => (e as Error).message === "Failed to fetch" ? "CORE isn't reachable right now. Call +91 93183 87366 or email info@nexcoreglobalsolution.com." : (e as Error).message;

  /** One question → one answer. Returns what to speak; the caller (voice session or read-aloud) speaks it. */
  async function ask(message: string, voiceIn: boolean, conf?: number): Promise<Spoken | null> {
    setMsgs((x) => [...x, { role: "user", text: message, voice: voiceIn }]); setText(""); setBusy(true);
    try {
      const a = (await api({ message, inputMode: voiceIn ? "voice" : "text", asrConfidence: conf })) as CoreAnswer;
      show(a); return a.speak ? { speak: a.speak, lang: a.lang } : null;
    } catch (e) { setMsgs((x) => [...x, { role: "error", text: offline(e) }]); return null; }
    finally { setBusy(false); }
  }
  async function send(m: string) {
    const message = m.trim(); if (!message || busy) return;
    if (sess.current?.active) { setText(""); if (sess.current.state !== "paused") sess.current.mute(); void sess.current.submit(message, false); return; }
    const fromVoice = asr.current; asr.current = null;
    stopReading();
    const r = await ask(message, !!fromVoice, fromVoice?.confidence);
    if (r && (speakOn || fromVoice)) void readAloud(r.speak, r.lang);
  }

  async function command(c: Command, s: VoiceSession): Promise<Spoken | null> {
    const L = s.lang ?? "hi-Latn", say = (en: string, hl: string): Spoken => ({ speak: L === "en" ? en : hl, lang: L });
    const note = (title: string, text: string, draft?: { subject: string; body: string }) => setMsgs((x) => [...x, { role: "note", title, text, draft }]);
    const last = live.current.last;
    switch (c.cmd) {
      case "lang":
        setLang(c.lang); live.current.lang = c.lang;
        try { const a = (await api({ op: "repeat", lang: c.lang })) as CoreAnswer; show(a); return { speak: a.speak, lang: a.lang }; }
        catch { return { speak: c.lang === "en" ? "Sure, I'll reply in English from now on." : "Theek hai, ab isi bhasha mein jawab dunga.", lang: c.lang }; }
      case "readTable": return last?.table ? { speak: last.table.map((r) => `${r.label}: ${r.value}`).join(". ") + ".", lang: last.lang } : say("There's no table in the last answer.", "Pichhle jawab mein koi table nahi hai.");
      case "readSource": { const x = last?.citations[0]; return x ? { speak: `${x.title}, ${x.ref}. ${x.text ?? ""}`, lang: "en" } : say("The last answer has no official source.", "Pichhle jawab ka koi official source nahi hai."); }
      case "draftEmail":
        try { const d = await api({ op: "email", lang: L === "en" ? "en" : L }); note("Email draft · for your review", "Nothing is sent automatically. Edit it, then copy it into your email.", d); return say("Your email draft is ready on screen for review.", "Email ka draft screen par ready hai, ek baar check kar lijiye."); }
        catch { return say("Ask me something first, then I can draft an email about it.", "Pehle kuch poochiye, phir main uska email draft kar dunga."); }
      case "send":
        note("Review before sending", "To: no client selected. Sending isn't connected yet (no client records or email account are linked), so nothing was sent. Emails, filings, payments and changes to books will always need your explicit confirmation through an authorised connection.");
        return say("Nothing was sent. Sending isn't connected yet, and it would always need your confirmation first.", "Kuch bheja nahi gaya. Sending abhi connect nahi hai, aur hamesha aapki confirmation ke baad hi hoga.");
      case "clientFilings":
        note("Client records", "Client accounts and filings aren't connected to CORE yet, so no one's filings can be opened. Once the client portal and sign-in are live, CORE will ask which client you mean.");
        return say("Client records aren't connected yet, so I can't show filings.", "Client records abhi connect nahi hain, isliye filings nahi dikha sakta.");
      default: return null;
    }
  }

  function startVoiceChat() {
    voice.current?.stopListening(); stopReading(); setListening(false);
    const stt = webStt(() => { const l = live.current.lang; return RECOGNITION_LANG[l === "auto" ? (live.current.state.lang ?? "hi-Latn") : l]; });
    const device = webTts(() => live.current.voiceName || undefined);
    const tts = neural ? neuralTts(device) : device;
    if (!stt || !tts) { setVoiceNote("Voice chat needs speech recognition and speech output; this browser doesn't offer both. Chrome or Edge on desktop or Android works. You can still type."); return; }
    const s = new VoiceSession(stt, tts, {
      ask: (t, m) => ask(t, m.voice, m.voice ? 0.9 : undefined),
      command, onState: (st, info) => setVs({ st, info }), onTranscript: (t) => setText(t),
    });
    s.rate = rate; if (state.lang) s.lang = state.lang; sess.current = s; setVoiceNote(null);
    void s.start(); // straight from the click, so the browser shows its permission prompt
  }
  const inSession = vs.st !== "idle" && vs.st !== "ended";
  const [readingAloud, setReadingAloud] = useState(false);
  const [neural, setNeural] = useState(false);
  useEffect(() => { void neuralAvailable().then(setNeural); }, []);
  const reader = useRef<ReturnType<typeof neuralTts> | null>(null);
  const readToken = useRef(0);
  useEffect(() => {
    const id = setInterval(() => setReadingAloud(!inSession && typeof speechSynthesis !== "undefined" && speechSynthesis.speaking), 250);
    return () => clearInterval(id);
  }, [inSession]);
  const [neuralReading, setNeuralReading] = useState(false);
  const talking = vs.st === "speaking" || readingAloud || neuralReading;
  /** Read an answer aloud outside voice chat: natural voice when configured, else the device voice. */
  async function readAloud(text: string, l: Lang) {
    stopReading();
    if (!neural) { voice.current?.speak(text, l, voiceName || undefined, rate); return; }
    const r = (reader.current ??= neuralTts(webTts(() => live.current.voiceName || undefined)));
    const parts = phrases(sentences(speechify(text, l))), token = ++readToken.current;
    setNeuralReading(true);
    try { for (let i = 0; i < parts.length && token === readToken.current; i++) { if (parts[i + 1]) r.prefetch?.(parts[i + 1], { lang: l, rate }); await r.speak(parts[i], { lang: l, rate }); } }
    catch { /* shown on screen anyway */ }
    finally { if (token === readToken.current) setNeuralReading(false); }
  }
  function stopReading() { readToken.current++; reader.current?.stop(); voice.current?.stopSpeaking(); setNeuralReading(false); }

  function mic() {
    const v = voice.current; if (!v) return;
    if (listening) { v.stopListening(); return; }
    if (!v.canListen) { setVoiceNote("Voice input isn't supported in this browser. Please type instead."); return; }
    setVoiceNote(null); setListening(true);
    const l: Lang = lang === "auto" ? (state.lang ?? "hi-Latn") : lang;
    v.listen(l, {
      interim: (t) => setText(t),
      final: (t, c) => { setText(t); asr.current = { confidence: c }; void send(t); }, // voice in → reply spoken
      error: (code) => setVoiceNote(code === "not-allowed" ? "Microphone permission was denied." : code === "no-speech" ? "I didn't hear anything. Try again." : `Voice error: ${code}`),
      end: () => setListening(false),
    });
  }
  const onSubmit = (e: FormEvent) => { e.preventDefault(); void send(text); };

  const lastMsg = msgs.at(-1);
  const showWidgetTopics = compact && (msgs.length === 0 || (lastMsg?.role === "core" && lastMsg.a.kind === "greeting" && !busy));
  const sessionControls = (
    <span className="ml-auto flex flex-wrap gap-1.5">
      <button type="button" onClick={() => vs.st === "paused" ? void sess.current?.resume() : sess.current?.mute()} className="rounded-[4px] border border-sage/50 px-2 py-1 text-xs hover:bg-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage">{vs.st === "paused" ? "Resume" : "Mute mic"}</button>
      <button type="button" disabled={vs.st !== "speaking"} onClick={() => sess.current?.stopSpeaking()} className="rounded-[4px] border border-sage/50 px-2 py-1 text-xs hover:bg-olive disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage">Stop speaking</button>
      <button type="button" onClick={() => sess.current?.end()} className="inline-flex items-center gap-1 rounded-[4px] border border-error bg-error/25 px-2 py-1 text-xs text-parchment hover:bg-error/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage"><PhoneOff className="size-3" aria-hidden />End session</button>
    </span>
  );
  const focusInput = () => inputRef.current?.focus();
  const hasAudioActivity = readingAloud || neuralReading || listening;

  if (!compact) {
    const pageComposer = (
      <form onSubmit={onSubmit} className="rounded-[6px] border border-sage/60 bg-moss">
        <label htmlFor={inputId} className="sr-only">Message CORE</label>
        <textarea
          ref={inputRef}
          id={inputId}
          rows={msgs.length === 0 ? 3 : 2}
          value={text}
          onChange={(e) => { setText(e.target.value); asr.current = null; }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(text); } }}
          placeholder={listening ? "Listening… you can edit before sending" : "Type your question..."}
          className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2.5 text-[15px] leading-6 text-parchment placeholder:text-sage-pale/75 focus:outline-none sm:px-5 sm:pt-4 sm:text-base"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-dline px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <label htmlFor={langId} className="flex items-center gap-2 text-sm text-sage-pale">
              <span>Language</span>
              <span className="relative inline-flex items-center">
                <select
                  id={langId}
                  value={lang}
                  onChange={(e) => setLang(e.target.value as Lang | "auto")}
                  className="appearance-none rounded-[4px] border border-sage/55 bg-moss py-1.5 pl-3 pr-8 text-sm font-medium text-parchment transition-colors hover:border-sage focus:border-sage focus:outline-none"
                >
                  {LANGS.map((x) => <option key={x.v} value={x.v} className="bg-moss text-parchment">{x.l}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 size-3.5 text-sage-pale" aria-hidden />
              </span>
            </label>
            <div className="flex items-center gap-1.5">
              <label htmlFor={voiceId} className="flex items-center gap-2 text-sm text-sage-pale">
                <span>Voice</span>
                <span className="relative inline-flex items-center">
                  <select
                    id={voiceId}
                    value={voiceName}
                    onChange={(e) => setVoiceName(e.target.value)}
                    className="max-w-[11rem] appearance-none rounded-[4px] border border-sage/55 bg-moss py-1.5 pl-3 pr-8 text-sm font-medium text-parchment transition-colors hover:border-sage focus:border-sage focus:outline-none"
                  >
                    <option value="" className="bg-moss text-parchment">Automatic</option>
                    {voices.map((v) => <option key={v.name} value={v.name} className="bg-moss text-parchment">{v.name} ({v.lang})</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 size-3.5 text-sage-pale" aria-hidden />
                </span>
              </label>
              <button
                ref={settingsBtnRef}
                type="button"
                onClick={() => setSettingsOpen((v) => !v)}
                aria-expanded={settingsOpen}
                aria-controls={settingsId}
                aria-label="Voice preferences"
                title="Read-aloud and speed settings"
                className="inline-flex size-8 items-center justify-center rounded-[4px] border border-sage/55 bg-moss text-sage-pale transition-colors hover:border-sage hover:text-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage"
              >
                <SlidersHorizontal className="size-3.5" aria-hidden />
              </button>
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2.5 sm:gap-3">
            {inSession ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <CoreAvatar talking={talking} listening={vs.st === "listening"} size={32} rate={rate} />
                <span className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 font-medium ${vs.st === "listening" ? "bg-olive text-sage-pale" : vs.st === "speaking" ? "bg-olive text-parchment" : "border border-sage/45 bg-moss text-parchment"}`}>
                  <span aria-hidden className={`size-2 rounded-full ${vs.st === "listening" ? "animate-pulse bg-sage" : vs.st === "speaking" ? "bg-parchment" : "bg-sage-pale"}`} />
                  {vs.st[0].toUpperCase() + vs.st.slice(1)}
                </span>
                <span role="status" aria-live="polite" className="text-sage-pale">{(vs.info && INFO_TXT[vs.info]) || STATE_TXT[vs.st]}</span>
                {sessionControls}
              </div>
            ) : (
              <>
                {hasAudioActivity && (
                  <button
                    type="button"
                    onClick={() => { if (listening) voice.current?.stopListening(); stopReading(); }}
                    aria-label="Stop"
                    className="inline-flex items-center gap-1.5 rounded-[4px] border border-sage/60 px-3 py-2 text-sm text-parchment transition-colors hover:bg-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage"
                  >
                    <Square className="size-3.5 fill-current" aria-hidden />
                    <span>Stop</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={startVoiceChat}
                  className="inline-flex items-center gap-2 rounded-[4px] border border-sage/60 bg-transparent px-3.5 py-2 text-sm font-medium text-parchment transition-colors hover:bg-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage"
                >
                  <Mic className="size-4 shrink-0 text-sage-pale" aria-hidden />
                  <span>Start voice chat</span>
                </button>
              </>
            )}
            <button
              type="submit"
              disabled={busy || !text.trim()}
              aria-label="Send"
              className="flex h-9 w-12 shrink-0 items-center justify-center rounded-[4px] border border-sage/60 bg-olive text-parchment transition-colors hover:bg-olive/80 disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage"
            >
              <SendHorizontal className="size-[18px]" aria-hidden />
            </button>
          </div>

          {settingsOpen && (
            <div id={settingsId} ref={settingsRef} className="absolute left-4 top-full z-20 mt-2 w-[min(280px,calc(100vw-2.5rem))] space-y-3 rounded-[6px] border border-sage/60 bg-moss p-3.5 text-xs sm:left-5">
              <label className="flex items-center justify-between gap-3 text-parchment">
                <span>Read answers aloud</span>
                <input type="checkbox" checked={speakOn} onChange={(e) => { setSpeakOn(e.target.checked); if (!e.target.checked) stopReading(); }} className="size-4 accent-sage" />
              </label>
              <label className="flex flex-col gap-1 text-sage-pale">
                <span>Speed</span>
                <select value={rate} onChange={(e) => setRate(Number(e.target.value))} className="w-full rounded-[4px] border border-sage/55 bg-moss px-2.5 py-1.5 text-xs text-parchment focus:border-sage focus:outline-none">
                  <option value={0.85} className="bg-moss text-parchment">Slow</option>
                  <option value={1} className="bg-moss text-parchment">Normal</option>
                  <option value={1.2} className="bg-moss text-parchment">Fast</option>
                </select>
              </label>
              <button type="button" onClick={stopReading} className="inline-flex w-full items-center justify-center gap-1.5 rounded-[4px] border border-sage/55 bg-moss px-2.5 py-1.5 text-xs text-parchment hover:bg-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage" aria-label="Stop speaking">
                <Square className="size-3" aria-hidden />Stop speaking
              </button>
            </div>
          )}
        </div>
      </form>
    );

    return (
      <div className="mx-auto flex w-full max-w-[1244px] flex-col px-5 pb-12 pt-8 text-parchment [color-scheme:dark] sm:px-8 sm:pt-10 lg:pt-12">
        {msgs.length === 0 ? (
          <>
            <div className="text-center">
              <div className="flex items-center justify-center gap-3">
                <CoreOrb size={44} />
                <span className="font-display text-xl font-bold tracking-[0.14em] text-parchment sm:text-[22px]">CORE</span>
              </div>
              <h1 className="mt-5 font-display text-[32px] font-bold leading-[1.12] tracking-[-0.02em] text-parchment sm:text-5xl lg:text-[54px]">
                What would you like to ask?
              </h1>
              <p className="mt-3 text-[15px] text-sage-pale sm:text-[17px]">
                Ask about GST, tax and compliance in English, Hindi or Hinglish.
              </p>
            </div>

            <div className="mt-7 sm:mt-8">
              {pageComposer}
              {voiceNote && <p className="mt-2 text-xs text-sage-pale" role="status">{voiceNote}</p>}
            </div>

            <section aria-labelledby="core-suggested-heading" className="mt-8">
              <h2 id="core-suggested-heading" className="text-left font-sans text-base font-bold tracking-normal text-parchment sm:text-[17px]">
                Suggested questions
              </h2>
              <div className="mt-3 space-y-2.5">
                {PAGE_SUGGESTED.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void send(q)}
                    className="flex w-full items-center justify-between gap-4 rounded-[6px] border border-sage/55 bg-moss px-4 py-3.5 text-left text-[15px] text-parchment transition-colors hover:border-sage hover:bg-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage sm:px-5"
                  >
                    <span>{q}</span>
                    <ArrowRight className="size-4 shrink-0 text-sage-pale" aria-hidden />
                  </button>
                ))}
              </div>
            </section>

            {demoMode && (
              <p className="mt-7 text-center text-[13px] text-sage-pale">
                Demo mode · Answers come from the NexCore catalogue.
              </p>
            )}
          </>
        ) : (
          <div className="flex min-h-[calc(100vh-220px)] flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dline pb-4">
              <div className="flex items-center gap-3">
                <CoreOrb size={34} />
                <div>
                  <span className="font-display text-base font-bold tracking-[0.12em] text-parchment">CORE</span>
                  <span className="block text-xs text-sage-pale">GST, tax and compliance assistant</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { stopReading(); setMsgs([]); setState({}); try { sessionStorage.removeItem(HISTORY); } catch {} }}
                className="rounded-[4px] border border-sage/55 px-3 py-1.5 text-xs font-medium text-parchment transition-colors hover:border-sage hover:bg-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage"
              >
                New conversation
              </button>
            </div>

            <div className="flex-1 space-y-6 py-6" aria-live="polite">
              {msgs.map((m, i) => m.role === "user" ? (
                <div key={i} className="group flex items-center justify-end gap-2">
                  <button type="button" onClick={() => { if (sess.current?.active && sess.current.state !== "paused") sess.current.mute(); setText(m.text); focusInput(); }} className="rounded-[4px] p-1.5 text-sage-pale opacity-0 transition-opacity hover:text-parchment focus-visible:opacity-100 group-hover:opacity-100" aria-label="Edit and ask again"><Pencil className="size-3.5" aria-hidden /></button>
                  <p className="w-fit max-w-[85%] break-words [overflow-wrap:anywhere] rounded-[6px] bg-olive px-4 py-2.5 text-[15px] leading-snug text-parchment">
                    {m.voice && <Mic className="mr-1.5 inline size-3.5 opacity-80" aria-label="Spoken" />}{m.text}
                  </p>
                </div>
              ) : m.role === "note" ? (
                <div key={i} className="max-w-[94%] rounded-[6px] border border-sage/50 bg-olive/35 px-5 py-4 text-sm">
                  <p className="mb-1 text-xs font-semibold text-sage-pale">CORE · {m.title}</p>
                  {m.draft && <><p><b>Subject:</b> {m.draft.subject}</p><textarea defaultValue={m.draft.body} rows={8} aria-label="Email draft" className="mt-2 w-full rounded-[4px] border border-sage/55 bg-moss p-2 text-parchment" />
                    <button type="button" onClick={(e) => { const btn = e.currentTarget, ta = btn.previousSibling as HTMLTextAreaElement; void navigator.clipboard?.writeText(ta.value).then(() => { btn.textContent = "Copied"; }).catch(() => ta.select()); }} className="mt-1 rounded-[4px] border border-sage/55 px-2 py-1 text-xs text-sage-pale hover:bg-olive">Copy draft</button></>}
                  <p className="mt-1 text-parchment/90">{m.text}</p>
                </div>
              ) : m.role === "error" ? (
                <p key={i} role="alert" className="max-w-[90%] break-words [overflow-wrap:anywhere] rounded-[6px] border border-error bg-error/25 px-4 py-3 text-sm text-parchment">{m.text}</p>
              ) : <Answer key={i} a={m.a} onSend={send} onSpeak={(t, l) => void readAloud(t, l)} />)}
              {busy && <p className="text-sm text-sage-pale">CORE is checking the sources…</p>}
              <div ref={end} />
            </div>

            <div className="sticky bottom-0 z-10 space-y-2 border-t border-dline bg-moss pb-4 pt-3">
              {voiceNote && <p className="text-xs text-sage-pale" role="status">{voiceNote}</p>}
              {pageComposer}
              {demoMode && (
                <p className="text-center text-xs text-sage-pale">
                  Demo mode · Answers come from the NexCore catalogue.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-moss text-parchment [color-scheme:dark]">
      <div className="relative shrink-0 border-b border-dline bg-moss px-3.5 py-2 text-xs sm:px-4 sm:text-[13px]">
        <div className="flex items-center gap-2 sm:gap-3">
          <label htmlFor={langId} className="flex shrink-0 items-center gap-1.5 text-sage-pale sm:gap-2">
            <span>Language</span>
            <span className="relative inline-flex items-center">
              <select
                id={langId}
                value={lang}
                onChange={(e) => setLang(e.target.value as Lang | "auto")}
                className="appearance-none rounded-[4px] border border-sage/55 bg-moss py-1 pl-2 pr-6 text-xs font-medium text-parchment transition-colors hover:border-sage focus:border-sage focus:outline-none sm:pl-2.5 sm:pr-7 sm:text-[13px]"
              >
                {LANGS.map((x) => <option key={x.v} value={x.v} className="bg-moss text-parchment">{x.l}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-1.5 size-3.5 text-sage-pale sm:right-2" aria-hidden />
            </span>
          </label>
          <span aria-hidden className="h-4 w-px shrink-0 bg-sage/35" />
          <button
            ref={settingsBtnRef}
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            aria-expanded={settingsOpen}
            aria-controls={settingsId}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[4px] px-1 py-1 text-parchment transition-colors hover:bg-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage sm:px-1.5"
          >
            <Settings className="size-3.5 shrink-0 text-sage-pale sm:size-4" aria-hidden />
            <span>Voice settings</span>
          </button>
        </div>
        {settingsOpen && (
          <div id={settingsId} ref={settingsRef} className="absolute left-3 right-3 top-full z-20 mt-1.5 space-y-3 rounded-[6px] border border-sage/60 bg-moss p-3.5 text-xs">
            <label className="flex items-center justify-between gap-3 text-parchment">
              <span>Read answers aloud</span>
              <input type="checkbox" checked={speakOn} onChange={(e) => { setSpeakOn(e.target.checked); if (!e.target.checked) stopReading(); }} className="size-4 accent-sage" />
            </label>
            <label className="flex flex-col gap-1 text-sage-pale">
              <span>Voice</span>
              <select value={voiceName} onChange={(e) => setVoiceName(e.target.value)} className="w-full rounded-[4px] border border-sage/55 bg-moss px-2.5 py-1.5 text-xs text-parchment focus:border-sage focus:outline-none">
                <option value="" className="bg-moss text-parchment">Automatic</option>
                {voices.map((v) => <option key={v.name} value={v.name} className="bg-moss text-parchment">{v.name} ({v.lang})</option>)}
              </select>
            </label>
            <div className="flex items-end justify-between gap-2">
              <label className="flex flex-1 flex-col gap-1 text-sage-pale">
                <span>Speed</span>
                <select value={rate} onChange={(e) => setRate(Number(e.target.value))} className="w-full rounded-[4px] border border-sage/55 bg-moss px-2.5 py-1.5 text-xs text-parchment focus:border-sage focus:outline-none">
                  <option value={0.85} className="bg-moss text-parchment">Slow</option>
                  <option value={1} className="bg-moss text-parchment">Normal</option>
                  <option value={1.2} className="bg-moss text-parchment">Fast</option>
                </select>
              </label>
              <button type="button" onClick={stopReading} className="inline-flex h-[30px] shrink-0 items-center gap-1.5 rounded-[4px] border border-sage/55 bg-moss px-2.5 text-xs text-parchment hover:bg-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage" aria-label="Stop speaking">
                <Square className="size-3" aria-hidden />Stop
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
        {msgs.length === 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs">
              <CoreOrb size={20} animate={false} />
              <span className="font-semibold text-parchment">CORE</span>
              <span aria-hidden className="text-sage-pale">·</span>
              <span className="text-sage-pale">Rule-based</span>
            </div>
            <p className="text-[15px] font-normal leading-relaxed text-parchment">Hello! How can I help with GST, tax or company compliance?</p>
          </div>
        )}
        {msgs.map((m, i) => m.role === "user" ? (
          <div key={i} className="group flex items-center justify-end gap-1.5">
            <button type="button" onClick={() => { if (sess.current?.active && sess.current.state !== "paused") sess.current.mute(); setText(m.text); focusInput(); }} className="rounded-[4px] p-1 text-sage-pale opacity-0 transition-opacity hover:text-parchment focus-visible:opacity-100 group-hover:opacity-100" aria-label="Edit and ask again"><Pencil className="size-3.5" aria-hidden /></button>
            <p className="w-fit max-w-[82%] break-words [overflow-wrap:anywhere] rounded-[6px] bg-olive px-4 py-2 text-[15px] leading-snug text-parchment">
              {m.voice && <Mic className="mr-1.5 inline size-3.5 opacity-80" aria-label="Spoken" />}{m.text}
            </p>
          </div>
        ) : m.role === "note" ? (
          <div key={i} className="space-y-1.5 text-sm break-words [overflow-wrap:anywhere]">
            <p className="text-xs font-semibold text-sage-pale">CORE · {m.title}</p>
            {m.draft && <><p><b>Subject:</b> {m.draft.subject}</p><textarea defaultValue={m.draft.body} rows={8} aria-label="Email draft" className="mt-2 w-full rounded-[4px] border border-sage/55 bg-moss p-2 text-parchment" />
              <button type="button" onClick={(e) => { const btn = e.currentTarget, ta = btn.previousSibling as HTMLTextAreaElement; void navigator.clipboard?.writeText(ta.value).then(() => { btn.textContent = "Copied"; }).catch(() => ta.select()); }} className="mt-1 rounded-[4px] border border-sage/55 px-2 py-1 text-xs text-sage-pale hover:bg-olive">Copy draft</button></>}
            <p className="text-parchment/90">{m.text}</p>
          </div>
        ) : m.role === "error" ? (
          <p key={i} role="alert" className="max-w-[90%] break-words [overflow-wrap:anywhere] rounded-[6px] border border-error bg-error/25 px-4 py-2.5 text-sm text-parchment">{m.text}</p>
        ) : <Answer key={i} a={m.a} compact onSend={send} onSpeak={(t, l) => void readAloud(t, l)} />)}
        {showWidgetTopics && <TopicRows onSelect={(s) => void send(s)} />}
        {busy && <p className="text-sm text-sage-pale">CORE is checking the sources…</p>}
        <div ref={end} />
      </div>

      {voiceNote && <p className="shrink-0 px-4 pb-1 text-xs text-sage-pale" role="status">{voiceNote}</p>}
      <div className="shrink-0 px-4 pb-2.5 pt-1">
        {!inSession ? (
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={startVoiceChat} className="inline-flex items-center gap-2 text-[13px] font-medium text-sage-pale transition-colors hover:text-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage">
              <WaveformIcon className="size-4 shrink-0" />
              <span>Start voice chat</span>
            </button>
            {(readingAloud || neuralReading) && (
              <button type="button" onClick={stopReading} aria-label="Stop speaking" className="inline-flex items-center gap-1 text-xs font-medium text-sage-pale hover:text-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage">
                <Square className="size-3 fill-current" aria-hidden />
                <span>Stop</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 font-medium ${vs.st === "listening" ? "bg-olive text-sage-pale" : vs.st === "speaking" ? "bg-olive text-parchment" : "border border-sage/45 bg-moss text-parchment"}`}>
              <span aria-hidden className={`size-2 rounded-full ${vs.st === "listening" ? "animate-pulse bg-sage" : vs.st === "speaking" ? "bg-parchment" : "bg-sage-pale"}`} />
              {vs.st[0].toUpperCase() + vs.st.slice(1)}
            </span>
            <span role="status" aria-live="polite" className="text-sage-pale">{(vs.info && INFO_TXT[vs.info]) || STATE_TXT[vs.st]}</span>
            {sessionControls}
          </div>
        )}
      </div>
      <form onSubmit={onSubmit} className="flex shrink-0 items-center gap-2 border-t border-dline px-4 py-3">
        <label htmlFor={inputId} className="sr-only">Message CORE</label>
        <textarea
          ref={inputRef}
          id={inputId}
          rows={1}
          value={text}
          onChange={(e) => { setText(e.target.value); asr.current = null; }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(text); } }}
          placeholder={listening ? "Listening… you can edit before sending" : "Type your message"}
          className="h-11 min-w-0 flex-1 resize-none overflow-y-auto rounded-[4px] border border-sage/55 bg-moss px-3 py-2.5 text-[13px] leading-5 text-parchment [scrollbar-width:none] placeholder:text-sage-pale/75 focus:border-sage focus:outline-none sm:px-3.5 sm:text-sm [&::-webkit-scrollbar]:hidden"
        />
        <button
          type="button"
          onClick={mic}
          aria-pressed={listening}
          aria-label={listening ? "Stop listening" : "Speak"}
          className={`flex size-11 shrink-0 items-center justify-center rounded-[4px] border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage ${listening ? "animate-pulse border-error bg-error/30 text-parchment" : "border-sage/55 bg-moss text-parchment hover:bg-olive"}`}
        >
          {listening ? <MicOff className="size-[18px]" aria-hidden /> : <Mic className="size-[18px]" aria-hidden />}
        </button>
        <button
          type="submit"
          disabled={busy || !text.trim()}
          aria-label="Send"
          className="flex size-11 shrink-0 items-center justify-center rounded-[4px] border border-sage/55 bg-olive text-parchment transition-colors hover:bg-olive/80 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage"
        >
          <SendHorizontal className="size-[18px]" aria-hidden />
        </button>
      </form>
      {listening && <p className="shrink-0 px-4 pb-2 text-[11px] text-sage-pale">Microphone on. Nexcore doesn&apos;t store audio; your browser&apos;s speech service turns it into text.</p>}
    </div>
  );
}

function TopicRows({ onSelect }: { onSelect: (msg: string) => void }) {
  return (
    <div className="divide-y divide-dline pt-1">
      {WIDGET_TOPICS.map((t) => (
        <button
          key={t.label}
          type="button"
          onClick={() => onSelect(t.send)}
          className="flex w-full items-center justify-between py-3 text-left text-[15px] font-normal text-parchment transition-colors hover:text-sage-pale focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage"
        >
          <span>{t.label}</span>
          <ChevronRight className="size-4 shrink-0 text-sage-pale" aria-hidden />
        </button>
      ))}
    </div>
  );
}

function Answer({ a, compact, onSend, onSpeak }: { a: CoreAnswer; compact?: boolean; onSend: (m: string) => void; onSpeak: (t: string, l: Lang) => void }) {
  return (
    <div className={compact ? "space-y-2 text-[15px] font-normal leading-relaxed text-parchment break-words [overflow-wrap:anywhere]" : "max-w-[94%] rounded-[6px] border border-sage/50 bg-olive/25 px-5 py-4 text-[15px] leading-relaxed break-words [overflow-wrap:anywhere]"}>
      {compact ? (
        <div className="flex items-center gap-2 text-xs">
          <CoreOrb size={20} animate={false} />
          <span className="font-semibold text-parchment">CORE</span>
          <span aria-hidden className="text-sage-pale">·</span>
          <span className="text-sage-pale" title={MODE_TIP[a.meta.mode]}>{COMPACT_MODE_LABEL[a.meta.mode]}</span>
        </div>
      ) : (
        <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
          <CoreOrb size={22} animate={false} />
          <span className="font-semibold text-parchment">CORE</span>
          <span className="rounded-[4px] border border-brass bg-moss px-1.5 py-0.5 font-medium text-parchment" title={MODE_TIP[a.meta.mode]}>{MODE_LABEL[a.meta.mode]}</span>
          {a.speak && <button type="button" onClick={() => onSpeak(a.speak, a.lang)} className="ml-auto inline-flex items-center gap-1 rounded-[4px] border border-sage/60 px-2.5 py-0.5 text-sage-pale hover:bg-olive hover:text-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage" aria-label="Listen to this answer"><Volume2 className="size-3.5" aria-hidden />Listen</button>}
        </div>
      )}
      {a.lead && <p className={compact ? "font-normal text-parchment" : "font-medium"}>{a.lead}</p>}
      {a.claims.length > 0 && <ul className="mt-2 space-y-1.5 text-sm text-parchment/90">{a.claims.map((c, i) => (
        <li key={i} className="flex gap-2"><span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-sage" /><span>{c.text}{" "}{c.cites.map((n) => {
          const s = a.citations.find((x) => x.n === n)!;
          return <a key={n} href={s.url} target="_blank" rel="noopener noreferrer" title={`${s.title}, ${s.ref}`} className="ml-0.5 rounded-[4px] bg-olive px-1 text-[11px] font-semibold text-sage-pale no-underline hover:bg-sage hover:text-ink">[{n}]</a>;
        })}</span></li>))}</ul>}
      {a.table && <dl className={`mt-3 divide-y divide-dline rounded-[6px] border border-dline bg-moss text-sm`}>{a.table.map((r, i) => (
        <div key={i} className="flex items-start justify-between gap-3 px-3 py-1.5"><dt className="text-parchment/90">{r.label}{r.note && <span className="block text-xs text-sage-pale">{r.note}</span>}</dt><dd className="num shrink-0 text-right font-semibold">{r.value}</dd></div>))}</dl>}
      {a.checklist && a.checklist.length > 0 && <ul className="mt-3 space-y-1 text-sm">{a.checklist.map((c) => <li key={c} className="flex gap-2"><span aria-hidden className="mt-0.5 text-sage">☐</span>{c}</li>)}</ul>}
      {a.ask && <p className={compact ? "mt-2 border-l-2 border-sage pl-3 text-sm text-parchment" : "mt-3 rounded-[4px] border border-sage/45 bg-olive/35 px-3 py-2 text-sm text-parchment"}>{a.ask}</p>}
      {a.warnings.length > 0 && <ul className="mt-3 space-y-1 text-xs text-parchment"><li className="hidden" />{a.warnings.map((w, i) => <li key={i}><span className="text-brass" aria-hidden>⚠ </span>{w}</li>)}</ul>}
      {a.citations.length > 0 && (
        <details className="mt-3 text-xs text-sage-pale">
          <summary className="cursor-pointer text-parchment">Sources ({a.citations.length}) · checked {a.meta.sourcesCheckedAt ?? "—"}</summary>
          <ol className="mt-2 space-y-1.5">{a.citations.map((c) => (
            <li key={c.n}>[{c.n}] <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-sage-pale underline underline-offset-2 hover:text-parchment">{c.title}</a>, {c.ref} · <span className="rounded-[4px] border border-sage/45 px-1">{DOC_LABEL[c.docType] ?? c.docType}</span> · in force from {c.effectiveFrom}</li>))}</ol>
        </details>)}
      {a.actions.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{a.actions.map((x) => x.href
        ? <Link key={x.label} href={x.href} className="rounded-[4px] border border-sage/60 px-3 py-1 text-sm text-sage-pale hover:border-sage hover:bg-olive hover:text-parchment">{x.label}</Link>
        : <button key={x.label} type="button" onClick={() => onSend(x.send!)} className="rounded-[4px] border border-sage/60 px-3 py-1 text-sm text-sage-pale hover:border-sage hover:bg-olive hover:text-parchment">{x.label}</button>)}</div>}
      {compact && a.speak && (
        <div className="pt-0.5">
          <button type="button" onClick={() => onSpeak(a.speak, a.lang)} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-sage-pale transition-colors hover:text-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage" aria-label="Listen to this answer">
            <Volume2 className="size-4 shrink-0" aria-hidden />
            <span>Listen</span>
          </button>
        </div>
      )}
    </div>
  );
}
