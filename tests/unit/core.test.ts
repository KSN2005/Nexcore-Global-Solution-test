import { describe, it, expect } from "vitest";
import { coreReply, routeAgent } from "@/server/services/core-service";
import { allServices } from "@/config/catalogue";

const search = async (t: string) => allServices().filter((s) => s.name.toLowerCase().includes(t))
  .map((s) => ({ slug: s.slug, name: s.name, division: s.division, regulated: s.regulated }));

describe("CORE demo", () => {
  it("routes to specialist agents", () => {
    expect(routeAgent("I need GST registration")).toBe("CORE Compliance");
    expect(routeAgent("register a trademark")).toBe("CORE Business");
    expect(routeAgent("build me a website")).toBe("CORE Technology");
    expect(routeAgent("hello")).toBe("CORE Support");
  });
  it("answers only with real catalogue matches, labelled as demo", async () => {
    const r = await coreReply("I need GST registration", search);
    expect(r.mode).toBe("demo");
    expect(r.disclaimer).toMatch(/not from an AI model/);
    expect(r.services[0].slug).toBe("gst-registration");
  });
  it("refuses secrets and escalates", async () => {
    const r = await coreReply("my OTP is 123456", search);
    expect(r.services).toEqual([]); expect(r.escalate).toBe(true);
  });
  it("escalates when nothing matches", async () => {
    const r = await coreReply("zzqx", search);
    expect(r.escalate).toBe(true);
  });
  it("mentions professional sign-off for regulated work", async () => {
    const r = await coreReply("trademark", search);
    expect(r.text).toMatch(/authorised professional/);
  });
});
