import { describe, expect, it, vi } from "vitest";
import { VoiceSession, echoScore, type Stt, type SttEvents, type Tts, type SessionState } from "@/features/core/lib/voice-session";
import { runCore, repeatLast, type CoreState } from "@/features/core/lib/pipeline";
import { wordsToDigits, speechify } from "@/features/core/lib/speech";
import { parseCommand } from "@/features/core/lib/commands";

function rig(opts: { overlap?: boolean; denyMic?: boolean; ttsFail?: boolean; syncEnd?: boolean } = {}) {
  let t = 0; const timers: { at: number; f: () => void; id: number }[] = []; let id = 0;
  const clock = { now: () => t, setTimeout: (f: () => void, ms: number) => { timers.push({ at: t + ms, f, id: ++id }); return id; }, clearTimeout: (h: unknown) => { const i = timers.findIndex((x) => x.id === h); if (i >= 0) timers.splice(i, 1); } };
  const advance = async (ms: number) => { t += ms; for (const x of timers.filter((y) => y.at <= t)) { timers.splice(timers.indexOf(x), 1); x.f(); } await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0)); };
  let ev!: SttEvents; const mic = { open: false, starts: 0 };
  const stt: Stt = { bind: (e) => (ev = e), start: async () => { if (opts.denyMic) throw { code: "not_granted" }; mic.open = true; mic.starts++; }, stop: () => { mic.open = false; if (opts.syncEnd) ev.ended("stopped"); } };
  const said: string[] = []; let release: (() => void) | null = null;
  const tts: Tts = { overlapsListening: opts.overlap ?? true, stop: vi.fn(() => { release?.(); }),
    speak: (text) => { said.push(text); if (opts.ttsFail) return Promise.reject({ code: "network" }); return new Promise<void>((r) => { release = r; setTimeout(r, 0); }); } };
  const states: (SessionState | string)[] = [];
  let core: CoreState = {}; const shown: string[] = []; const asked: string[] = [];
  const s = new VoiceSession(stt, tts, {
    ask: async (text) => { asked.push(text); const a = runCore({ message: text, state: core, inputMode: "voice", asrConfidence: 0.95 }); core = a.state; shown.push(a.lead); return { speak: a.speak, lang: a.lang }; },
    command: (c) => { if (c.cmd === "lang") { const a = repeatLast(core, c.lang); if (a) { core = a.state; shown.push(a.lead); return { speak: a.speak, lang: a.lang }; } } return null; },
    onState: (st, info) => states.push(info ? `${st}:${info}` : st), onTranscript: () => {},
  }, clock);
  return { asked, s, say: (x: string) => ev.final(x), partial: (x: string) => ev.partial(x), advance, said, mic, states, shown, getCore: () => core };
}
const flush = async (r: ReturnType<typeof rig>) => { for (let i = 0; i < 6; i++) await r.advance(10); };

describe("acceptance conversation", () => {
  it("runs the full Hinglish voice conversation end to end", async () => {
    const r = rig();
    await r.s.start();
    expect(r.mic.open).toBe(true);
    r.say("Ek lakh atharah hazaar mein eighteen percent GST included hai.");
    await r.advance(600);
    r.say("GST kitna hai?"); // short pause inside the turn is allowed
    await r.advance(1300); await flush(r);
    expect(r.said.join(" ")).toBe("Is amount mein GST atharah hazaar rupaye hai. Taxable value ek lakh rupaye hai.");
    expect(r.shown.at(-1)).toMatch(/₹1,18,000 mein 18% GST shamil hai/);

    r.say("Aur total fifty-nine thousand ho toh?");
    await r.advance(1300); await flush(r);
    expect(r.said.at(-1)).toBe("Is amount mein GST nau hazaar rupaye hai. Taxable value pachaas hazaar rupaye hai.");

    r.say("Ab English mein repeat karo.");
    await r.advance(1300); await flush(r);
    expect(r.said.at(-1)).toBe("The GST in this amount is nine thousand rupees. The taxable value is fifty thousand rupees.");
    expect(r.getCore().lastCalc).toMatchObject({ tax: 900_000, base: 5_000_000 }); // same stored result, not recalculated

    r.say("Mic band karo.");
    await r.advance(1300); await flush(r);
    expect(r.mic.open).toBe(false);
    expect(r.s.state).toBe("paused");
    expect(r.states.at(-1)).toBe("paused:muted");
  });
});

describe("voice edge cases", () => {
  it("barge-in: 'Ruko, mera matlab tha…' stops playback, clears the queue and keeps the whole correction", async () => {
    const r = rig();
    await r.s.start();
    r.s.beginSpeech(); r.s.enqueue("First sentence.", "Second sentence.", "Third sentence.");
    r.partial("Ruko mera");
    expect(r.s.state).toBe("listening");
    r.say("Ruko, mera matlab tha total fifty-nine thousand, 18% GST inclusive");
    await r.advance(1300); await flush(r);
    expect(r.said).not.toContain("Third sentence.");
    expect(r.shown.at(-1)).toMatch(/₹59,000/);
  });
  it("echo: CORE's own words picked up by the mic are ignored", async () => {
    const r = rig();
    await r.s.start();
    r.s.beginSpeech(); r.s.enqueue("Is amount mein GST atharah hazaar rupaye hai.");
    r.say("is amount mein GST atharah hazaar rupaye hai");
    await r.advance(1300); await flush(r);
    expect(r.shown).toHaveLength(0);
    expect(echoScore("taxable value ek lakh", "Taxable value ek lakh rupaye hai.")).toBe(1);
  });
  it("denied microphone: the session shows the reason and typing still works", async () => {
    const r = rig({ denyMic: true });
    await r.s.start();
    expect(r.states.at(-1)).toBe("paused:mic-denied");
    await r.s.submit("GSTR-3B late fee kitni hai? turnover 1 crore", false);
    await flush(r);
    expect(r.shown.at(-1)).toMatch(/₹1,000/);
  });
  it("double submission of the same turn is ignored", async () => {
    const r = rig();
    await r.s.start();
    await Promise.all([r.s.submit("GST registration kab lena padega?", true), r.s.submit("GST registration kab lena padega?", true)]);
    await flush(r);
    expect(r.asked).toHaveLength(1);
  });
  it("network drop during playback: stops cleanly, keeps text, returns to listening", async () => {
    const r = rig({ ttsFail: true });
    await r.s.start();
    await r.s.submit("GSTR-3B late fee kitni hai? turnover 1 crore", true);
    await flush(r);
    expect(r.states).toContain("listening:playback-error");
    expect(r.mic.open).toBe(true);
    expect(r.shown.at(-1)).toMatch(/₹1,000/);
  });
  it("switching to typed chat mid-session uses the same pipeline and context", async () => {
    const r = rig();
    await r.s.start();
    r.say("1 lakh 18 hazaar mein 18% GST included hai, GST kitna hai?"); await r.advance(1300); await flush(r);
    r.s.mute();
    await r.s.submit("aur total 59000 ho toh?", false); await flush(r);
    expect(r.shown.at(-1)).toMatch(/₹59,000 mein 18% GST/);
    expect(r.mic.open).toBe(false);
  });
  it("without overlap support the mic closes while speaking and reopens after", async () => {
    const r = rig({ overlap: false });
    await r.s.start();
    await r.s.submit("GSTR-3B late fee kitni hai? turnover 1 crore", true); await flush(r);
    expect(r.mic.starts).toBeGreaterThanOrEqual(2);
    expect(r.mic.open).toBe(true);
  });
  it("end session releases the mic and cancels pending playback", async () => {
    const r = rig();
    await r.s.start();
    r.s.beginSpeech(); r.s.enqueue("One.", "Two.", "Three.");
    r.s.end();
    expect(r.mic.open).toBe(false);
    expect(r.s.state).toBe("ended");
    await flush(r);
    expect(r.said.length).toBeLessThanOrEqual(1);
  });
});

describe("engine quirks", () => {
  it("a repeated final segment from the recognizer is submitted once, not doubled", async () => {
    const r = rig(); await r.s.start();
    r.say("GST registration kab lena padega?"); r.say("GST registration kab lena padega?");
    await r.advance(1300); await flush(r);
    expect(r.asked).toEqual(["GST registration kab lena padega?"]);
  });
  it("ending by voice keeps the mic closed when the recognizer reports 'ended' synchronously", async () => {
    const r = rig({ syncEnd: true }); await r.s.start();
    r.say("Voice chat khatam karo."); await r.advance(1300); await flush(r);
    expect(r.s.state).toBe("ended"); expect(r.mic.open).toBe(false); expect(r.mic.starts).toBe(1);
  });
});

describe("speech helpers", () => {
  it("number words and spoken amounts", () => {
    expect(wordsToDigits("Ek lakh atharah hazaar mein eighteen percent")).toBe("118000 mein 18 percent");
    expect(wordsToDigits("iska example do")).toBe("iska example do");
    expect(speechify("₹1,05,50,000 at 18% for GSTR-3B [1]", "en")).toBe("one crore five lakh fifty thousand rupees at 18 percent for G S T R 3 B");
  });
  it.each([["Ruko", "stop"], ["Stop speaking", "stop"], ["Mic band karo", "mute"], ["Voice chat khatam karo", "end"], ["Dobara bolo", "replay"], ["Thoda dheere bolo", "rate"], ["Ab Hindi mein samjhao", "lang"], ["Iska email draft karo", "draftEmail"], ["Ye client ko bhej do", "send"], ["Mere client ki pending filings dikhao", "clientFilings"], ["GST kitna hai?", "none"]])("%s → %s", (t, c) => expect(parseCommand(t).cmd).toBe(c));
});

describe("smooth speech", () => {
  it("turns symbols and asides into natural phrasing", async () => {
    const { speechify } = await import("@/features/core/lib/speech");
    expect(speechify("Taxable value = amount × 100 ÷ (100 + 18); GST → amount − taxable value", "en"))
      .toBe("Taxable value equals amount times 100 divided by, 100 + 18, GST, amount − taxable value");
    expect(speechify("Notification 10/2019-CT applies (e.g. goods only).", "en")).toContain("10/2019");
    expect(speechify("HSN/SAC par depend", "hi-Latn")).toBe("H S N ya S A C par depend");
  });
  it("joins short sentences into phrases and keeps long ones apart", async () => {
    const { phrases } = await import("@/features/core/lib/speech");
    expect(phrases(["One.", "Two.", "x".repeat(198) + "."])).toEqual(["One. Two.", "x".repeat(198) + "."]);
  });
  it("prefers natural voices in the right language", async () => {
    const { pickVoice } = await import("@/features/core/lib/speech");
    const v = [{ name: "eSpeak en", lang: "en-IN" }, { name: "Microsoft Neerja Online (Natural) - English (India)", lang: "en-IN" }, { name: "Google US English", lang: "en-US" }];
    expect(pickVoice(v, "en-IN")?.name).toContain("Neerja");
    expect(pickVoice(v, "en-IN", "Google US English")?.name).toBe("Google US English");
    expect(pickVoice(v, "hi-IN")).toBeUndefined();
  });
  it("speaks queued sentences as one phrase", async () => {
    const said: string[] = []; let ev!: SttEvents;
    const s = new VoiceSession({ bind: (e) => (ev = e), start: async () => {}, stop: () => {} }, { overlapsListening: true, stop: () => {}, speak: async (t) => { said.push(t); } },
      { ask: async () => null, command: () => null, onState: () => {}, onTranscript: () => {} });
    void ev; await s.start(); await s.say({ speak: "Is amount mein GST ₹18,000 hai. Taxable value ₹1,00,000 hai.", lang: "hi-Latn" });
    expect(said).toEqual(["Is amount mein GST atharah hazaar rupaye hai. Taxable value ek lakh rupaye hai."]);
  });
});
