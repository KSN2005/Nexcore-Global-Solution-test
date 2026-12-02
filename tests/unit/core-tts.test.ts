import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { azureTts, cached } from "@/server/core/tts";
import { pickVoice } from "@/features/core/lib/speech";
import { VoiceSession } from "@/features/core/lib/voice-session";

describe("natural voice (Azure)", () => {
  const mk = () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return new Response(new Uint8Array([1, 2, 3])); }) as unknown as typeof fetch;
    return { calls, p: azureTts({ key: "secret-key", region: "centralindia", voiceEn: "en-IN-NeerjaNeural", voiceHi: "hi-IN-SwaraNeural", fetchImpl }) };
  };
  it("uses Neerja for English and Hinglish, Swara for Hindi, with the key only in a header", async () => {
    const { calls, p } = mk();
    await p.synthesize("GST <atharah> hazaar & \"total\"", "hi-Latn");
    await p.synthesize("जीएसटी", "hi");
    expect(calls[0].url).toBe("https://centralindia.tts.speech.microsoft.com/cognitiveservices/v1");
    expect(calls[0].init.body).toContain('<voice name="en-IN-NeerjaNeural">GST &lt;atharah&gt; hazaar &amp; &quot;total&quot;</voice>');
    expect(calls[1].init.body).toContain('xml:lang="hi-IN"><voice name="hi-IN-SwaraNeural">');
    expect(String(calls[0].init.body)).not.toContain("secret-key");
    expect((calls[0].init.headers as Record<string, string>)["Ocp-Apim-Subscription-Key"]).toBe("secret-key");
  });
  it("caches repeats so 'dobara bolo' costs nothing", async () => {
    const { calls, p } = mk(); const c = cached(p);
    await c.synthesize("Namaste", "hi-Latn"); await c.synthesize("Namaste", "hi-Latn"); await c.synthesize("Namaste", "en");
    expect(calls).toHaveLength(2);
  });
  it("reports provider errors instead of returning silence", async () => {
    const p = azureTts({ key: "k", region: "centralindia", voiceEn: "en-IN-NeerjaNeural", voiceHi: "hi-IN-SwaraNeural", fetchImpl: (async () => new Response("no", { status: 401 })) as unknown as typeof fetch });
    await expect(p.synthesize("x", "en")).rejects.toThrow("tts_401");
  });
});

describe("female device voice", () => {
  const voices = [{ name: "Microsoft Prabhat Online (Natural) - English (India)", lang: "en-IN" }, { name: "Microsoft Neerja Online (Natural) - English (India)", lang: "en-IN" },
    { name: "Microsoft Madhur Online (Natural) - Hindi (India)", lang: "hi-IN" }, { name: "Microsoft Swara Online (Natural) - Hindi (India)", lang: "hi-IN" }, { name: "Google UK English Male", lang: "en-GB" }];
  it("picks the female natural voice in each language", () => {
    expect(pickVoice(voices, "en-IN")?.name).toContain("Neerja");
    expect(pickVoice(voices, "hi-IN")?.name).toContain("Swara");
  });
  it("still respects the voice the user chose", () => { expect(pickVoice(voices, "en-IN", voices[0].name)?.name).toContain("Prabhat"); });
});

describe("prefetch", () => {
  it("asks the voice to prepare the next phrase while the current one plays", async () => {
    const pre: string[] = [], said: string[] = [];
    const s = new VoiceSession({ bind: () => {}, start: async () => {}, stop: () => {} },
      { overlapsListening: true, stop: () => {}, prefetch: (t) => pre.push(t), speak: async (t) => { said.push(t); } },
      { ask: async () => null, command: () => null, onState: () => {}, onTranscript: () => {} });
    s.phraseMax = 30; await s.start();
    await s.say({ speak: "First line here. Second line here. Third one.", lang: "en" });
    expect(said).toEqual(["First line here.", "Second line here. Third one."]);
    expect(pre).toEqual(["Second line here. Third one."]);
  });
});
