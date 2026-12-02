import { test, expect } from "@playwright/test";

// Simulated microphone and speaker: the recognizer and speechSynthesis are replaced; everything else is real.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__said = []; w.__mic = { open: false };
    let inst: { onstart?: () => void; onresult?: (e: unknown) => void; onend?: () => void } | null = null;
    class Rec { lang = ""; continuous = false; interimResults = false; onstart?: () => void; onresult?: (e: unknown) => void; onerror?: (e: unknown) => void; onend?: () => void;
      start() { inst = this; /* eslint-disable-line @typescript-eslint/no-this-alias */ (w.__mic as { open: boolean }).open = true; setTimeout(() => this.onstart?.(), 0); }
      stop() { (w.__mic as { open: boolean }).open = false; inst = null; this.onend?.(); } }
    w.SpeechRecognition = Rec; w.webkitSpeechRecognition = Rec;
    w.__speak = (t: string) => { if (!inst) return false; inst.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] }); return true; };
    let cur: { onend?: () => void; onerror?: (e: unknown) => void } | null = null;
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [], addEventListener() {}, removeEventListener() {},
      cancel() { if (cur) { const c = cur; cur = null; c.onerror?.({ error: "interrupted" }); } },
      speak(u: { text: string; onend?: () => void }) { (w.__said as string[]).push(u.text); cur = u; setTimeout(() => { if (cur === u) { cur = null; u.onend?.(); } }, 60); } } });
    w.SpeechSynthesisUtterance = function (this: { text: string }, t: string) { this.text = t; };
  });
});

test("voice chat: acceptance conversation on the website", async ({ page }) => {
  await page.goto("/core?nointro");
  await page.getByRole("button", { name: "Start voice chat" }).click();
  const avatar = page.locator('video[src="/core/avatar-talk.mp4"]');
  await expect(avatar).toHaveCount(1);
  expect(await avatar.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true); // still while not speaking
  await expect(page.getByRole("status").filter({ hasText: "Listening" })).toBeVisible();
  const say = async (t: string) => { await expect.poll(() => page.evaluate((x) => (window as unknown as { __speak(t: string): boolean }).__speak(x), t)).toBe(true); };
  const said = () => page.evaluate(() => ((window as unknown as { __said: string[] }).__said).join(" "));
  await say("Ek lakh atharah hazaar mein eighteen percent GST included hai. GST kitna hai?");
  await expect.poll(said, { timeout: 8000 }).toContain("Is amount mein GST atharah hazaar rupaye hai. Taxable value ek lakh rupaye hai.");
  await say("Aur total fifty-nine thousand ho toh?");
  await expect.poll(said, { timeout: 8000 }).toContain("GST nau hazaar rupaye hai. Taxable value pachaas hazaar rupaye hai.");
  await say("Ab English mein repeat karo.");
  await expect.poll(said, { timeout: 8000 }).toContain("The GST in this amount is nine thousand rupees. The taxable value is fifty thousand rupees.");
  await say("Mic band karo.");
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __mic: { open: boolean } }).__mic.open)).toBe(false);
  await page.getByRole("button", { name: "End session" }).click();
  await expect(page.getByRole("button", { name: "Start voice chat" })).toBeVisible();
});

test("natural voice: answers are read with the server's neural voice when configured", async ({ page }) => {
  const fs = await import("node:fs");
  const mp3 = fs.readFileSync("tests/e2e/fixtures/silence.mp3");
  const asked: { text: string; lang: string }[] = [];
  await page.route("**/api/v1/core/tts", async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { ok: true, data: { enabled: true, provider: "azure" } } });
    asked.push(route.request().postDataJSON()); return route.fulfill({ body: mp3, contentType: "audio/mpeg" });
  });
  await page.goto("/core?nointro");
  await page.getByLabel("Message CORE").fill("GSTR-3B late fee kitni lagti hai?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect.poll(() => asked.length, { timeout: 8000 }).toBeGreaterThan(0);
  expect(asked[0].lang).toBe("hi-Latn");
  expect(asked[0].text).not.toContain("₹"); // amounts are spoken as words
  expect(await page.evaluate(() => ((window as unknown as { __said: string[] }).__said).length)).toBe(0); // device voice not used
});
