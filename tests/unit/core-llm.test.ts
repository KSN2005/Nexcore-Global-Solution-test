import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { runCore } from "@/features/core/lib/pipeline";
import { anthropicProvider } from "@/server/core/llm";
import { enhanceAnswer, explainGeneral } from "@/server/core/enhance";

const base = runCore({ message: "Bhai GST registration kab lena padega?" }, { now: new Date("2026-11-23") });
const fakeFetch = (text: string, status = 200) => vi.fn(async () => new Response(JSON.stringify({ content: [{ type: "text", text }], usage: { input_tokens: 412, output_tokens: 180 } }), { status }));
const prov = (f: typeof fetch) => anthropicProvider({ apiKey: "test", fast: "claude-haiku-5-5", strong: "claude-sonnet-5-5", maxTokens: 600, timeoutMs: 2000, fetchImpl: f });

describe("Claude step", () => {
  it("sends a budgeted request and accepts a rewrite that keeps facts and citations", async () => {
    const out = { lead: "Seedhi baat: turnover ₹20 lakh se upar gaya toh GST registration lena hoga; sirf goods ho toh zyaadatar States mein ₹40 lakh.", claims: base.claims.map((c) => ({ text: c.text + " ", cites: c.cites })), ask: base.ask };
    const f = fakeFetch(JSON.stringify(out));
    const a = await enhanceAnswer(base, "Bhai GST registration kab lena padega?", prov(f as never));
    expect(a.meta.mode).toBe("model-rephrased");
    expect(a.meta.tokens).toEqual({ input: 412, output: 180 });
    const req = JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(req).toMatchObject({ model: "claude-haiku-5-5", max_tokens: 600 });
  });
  it("rejects a rewrite that invents a figure or changes citations", async () => {
    const bad = { lead: "Limit ₹25 lakh hai.", claims: base.claims, ask: null };
    const a = await enhanceAnswer(base, "q", prov(fakeFetch(JSON.stringify(bad)) as never));
    expect(a.meta.mode).toBe("deterministic");
    expect(a.lead).toBe(base.lead);
    expect(a.meta.modelRejected).toBe("new figures");
    const swapped = { lead: base.lead, claims: base.claims.map((c) => ({ ...c, cites: [9] })), ask: null };
    expect((await enhanceAnswer(base, "q", prov(fakeFetch(JSON.stringify(swapped)) as never))).meta.modelRejected).toBe("citations changed");
  });
  it("falls back when the model errors or returns non-JSON", async () => {
    expect((await enhanceAnswer(base, "q", prov(fakeFetch("", 529) as never))).lead).toBe(base.lead);
    expect((await enhanceAnswer(base, "q", prov(fakeFetch("not json") as never))).lead).toBe(base.lead);
  });
  it("general explanations may not contain figures the user didn't give", async () => {
    expect(await explainGeneral("What is input tax credit?", "en", prov(fakeFetch("ITC lets you reduce output tax by tax paid on purchases.") as never))).not.toBeNull();
    expect(await explainGeneral("What is input tax credit?", "en", prov(fakeFetch("You can claim it within 180 days.") as never))).toBeNull();
  });
});
