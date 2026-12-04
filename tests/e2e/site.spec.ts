import { test, expect, type Page } from "@playwright/test";

const WIDTHS = [320, 360, 375, 390, 768, 1024, 1440, 1920];
const PAGES = [
  "/",
  "/services",
  "/services/finance-accounting-compliance",
  "/services/finance-accounting-compliance/gst-registration",
  "/transparent-pricing",
  "/calculators",
  "/calculators/gst-calculator",
  "/about",
  "/contact",
  "/core",
  "/solutions/usa",
  "/industries",
  "/products",
  "/resources",
  "/login",
];

async function go(page: Page, path: string) {
  await page.goto(path + (path.includes("?") ? "&" : "?") + "nointro");
  await page.locator("main h1").first().waitFor();
  await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
}

for (const w of WIDTHS) {
  test(`no horizontal overflow at ${w}px`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: w, height: 900 });
    for (const p of PAGES) {
      await go(page, p);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, `${p} overflows at ${w}px`).toBeLessThanOrEqual(0);
    }
  });
}

test("mobile landscape (667x375) has no horizontal overflow on core routes", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  for (const p of ["/", "/services", "/transparent-pricing", "/calculators", "/contact", "/core"]) {
    await go(page, p);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, `${p} overflows in landscape`).toBeLessThanOrEqual(0);
  }
});

test("official logo is in the header and footer", async ({ page }) => {
  await go(page, "/");
  await expect(page.locator("header img[src*='nexcore-horizontal-on-ivory']").first()).toBeVisible();
  await expect(page.locator("footer img[src*='nexcore-horizontal-on-charcoal']")).toBeVisible();
});

test("security headers and zero console/page errors across key routes", async ({ page }) => {
  const errors: string[] = [];
  const badResponses: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().includes("/api/v1/")) {
      badResponses.push(`${res.status()} ${res.url()}`);
    }
  });

  const firstRes = await page.goto("/?nointro");
  expect(firstRes?.status()).toBe(200);
  const headers = firstRes!.headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");

  for (const p of PAGES) {
    await go(page, p);
  }
  expect(errors, `Unexpected console/page errors: ${errors.join("; ")}`).toEqual([]);
  expect(badResponses, `Unexpected failed HTTP responses: ${badResponses.join("; ")}`).toEqual([]);
});

test("services mega menu and resources dropdown work cleanly", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await go(page, "/");
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Resources" }).click();
  await expect(page.locator("#menu-resources")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu-resources")).toBeHidden();

  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Services" }).click();
  const mega = page.locator("#mega-services");
  await expect(mega).toBeVisible();
  await mega.getByRole("link", { name: /Finance, Accounting and Compliance/i }).click();
  await expect(page).toHaveURL(/\/services\/finance-accounting-compliance/);
});

test("mobile menu opens cleanly and sits above floating CORE button", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "/");
  await page.getByRole("button", { name: "Menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Mobile menu" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("navigation", { name: "Mobile" })).toBeVisible();
  // Ensure Ask CORE inside the mobile drawer is clickable and floating widget doesn't sit above the drawer
  const topElemTag = await page.evaluate(() => {
    const el = document.elementFromPoint(350, 810);
    return el?.closest("#mobile-nav")?.id ?? el?.tagName ?? "none";
  });
  expect(topElemTag).toBe("mobile-nav");
  await drawer.getByRole("button", { name: "Close menu" }).click();
  await expect(drawer).toBeHidden();
});

test("client login placeholder preserves intended Phase 3 notice", async ({ page }) => {
  await go(page, "/");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator("header").getByRole("link", { name: "Client Login" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Client login" })).toBeVisible();
  await expect(page.getByText(/client portal isn't open yet/i)).toBeVisible();
});

test("service page shows documents, process and FAQ", async ({ page }) => {
  await go(page, "/services/finance-accounting-compliance");
  await expect(page.locator("main").getByRole("link", { name: /Virtual CFO/i })).toHaveCount(0);
  const retiredServiceRes = await page.goto("/services/finance-accounting-compliance/virtual-cfo?nointro");
  expect(retiredServiceRes?.status()).toBe(404);
  await go(page, "/services/finance-accounting-compliance/gst-registration");
  await expect(page.getByRole("heading", { level: 1, name: "GST Registration" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Documents required" })).toBeVisible();
  await page.getByRole("button", { name: /Is GST registration mandatory/ }).click();
  await expect(page.getByText(/regardless of turnover/)).toBeVisible();
});

test("contact form validates, retains input on 503 failure, and succeeds only on 201", async ({ page }) => {
  await go(page, "/contact");
  await page.getByRole("button", { name: "Request consultation" }).click();
  await expect(page.getByText("Enter your name")).toBeVisible();
  const form = page.locator("main form");
  await form.getByLabel("Name", { exact: true }).fill("Demo Customer (test)");
  await form.getByLabel("Email", { exact: true }).fill("demo@example.com");
  await form.getByLabel("What do you need help with?").selectOption("GST");
  await form.getByLabel("Message", { exact: true }).fill("Automated test enquiry for GST registration.");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Request consultation" }).click();
  const health = await (await page.request.get("/api/v1/health")).json();
  if (health.data.database === "connected") {
    await expect(page.getByText(/Your reference is NXL-/)).toBeVisible();
  } else {
    await expect(form.getByRole("alert")).toContainText("database isn't connected");
    // Input must remain retained when submission fails
    await expect(form.getByLabel("Name", { exact: true })).toHaveValue("Demo Customer (test)");
  }

  // Mock 201 success response to verify UI flow & idempotencyKey when visitor retries
  const capturedPayloads: { idempotencyKey?: string }[] = [];
  await page.route("**/api/v1/leads", async (route) => {
    const reqBody = route.request().postDataJSON() as { idempotencyKey?: string } | null;
    if (reqBody) capturedPayloads.push(reqBody);
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ data: { reference: "NXL-TEST1234", message: "Enquiry received. Our team will reply within one working day." } }),
    });
  });
  await form.getByRole("button", { name: "Request consultation" }).click();
  await expect(page.getByText(/Your reference is NXL-TEST1234/)).toBeVisible();
  expect(capturedPayloads[0]?.idempotencyKey).toMatch(/^[a-zA-Z0-9_-]{8,80}$/);
});

test("contact form stays readable, shows accessible alert, and retains inputs when Turnstile verification is missing in staging/prod", async ({ page }) => {
  await page.route("**/api/v1/leads", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: {
          code: "bot_protection_misconfigured",
          message: "Online submissions require security verification and are temporarily unavailable. Please contact our team by phone or email.",
        },
      }),
    });
  });
  await go(page, "/contact");
  const form = page.locator("main form");
  await form.getByLabel("Name", { exact: true }).fill("Priya Sharma");
  await form.getByLabel("Email", { exact: true }).fill("priya@example.com");
  await form.getByLabel("What do you need help with?").selectOption("GST");
  await form.getByLabel("Message", { exact: true }).fill("Need monthly GST filing support.");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Request consultation" }).click();

  const alert = form.getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(alert).toContainText("security verification");
  await expect(form.getByLabel("Name", { exact: true })).toHaveValue("Priya Sharma");
  await expect(form.getByLabel("Email", { exact: true })).toHaveValue("priya@example.com");
  await expect(form.getByLabel("Message", { exact: true })).toHaveValue("Need monthly GST filing support.");
});

test("transparent pricing filters and live calculator update dynamically", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await go(page, "/transparent-pricing");
  const searchBox = page.getByPlaceholder(/Search services, e\.g\. GST/i);
  await searchBox.fill("Trademark");
  await expect(page.locator("[data-count]")).toContainText(/\d+ service/);
  await page.locator("#calc-service").selectOption("trademark-registration");
  await expect(page.locator("[data-calc-output]")).toContainText("Contact for pricing");
});

test("calculator hub shows only the 8 retained tools, keeps figures out of URLs, and retires the 16 old URLs", async ({ page, request }) => {
  test.setTimeout(60_000);
  const RETAINED = [
    "/calculators/gst-calculator",
    "/calculators/income-tax-calculator",
    "/calculators/tds-calculator",
    "/calculators/fd-rd-calculator",
    "/calculators/depreciation-calculator",
    "/calculators/gst-late-fee-interest-calculator",
    "/calculators/break-even-calculator",
    "/calculators/salary-ctc-to-in-hand-calculator",
  ];
  const RETIRED = [
    "/calculators/emi-calculator",
    "/calculators/loan-eligibility-calculator",
    "/calculators/sip-lumpsum-calculator",
    "/calculators/compound-simple-interest-calculator",
    "/calculators/loan-prepayment-calculator",
    "/calculators/roi-calculator",
    "/calculators/hra-exemption-calculator",
    "/calculators/advance-tax-calculator",
    "/calculators/capital-gains-calculator",
    "/calculators/profit-margin-markup-calculator",
    "/calculators/working-capital-calculator",
    "/calculators/business-valuation-calculator",
    "/calculators/startup-runway-calculator",
    "/calculators/payroll-pf-esi-calculator",
    "/calculators/invoice-gst-calculator",
    "/calculators/currency-converter",
  ];

  // Homepage features strictly the 8 retained tools
  await page.setViewportSize({ width: 1440, height: 900 });
  await go(page, "/");
  const homeCalcLinks = page.locator("section[aria-labelledby='calc-h'] a[href^='/calculators/']");
  await expect(homeCalcLinks).toHaveCount(8);
  const homeHrefs = await homeCalcLinks.evaluateAll((els) => els.map((e) => new URL((e as HTMLAnchorElement).href).pathname));
  expect(new Set(homeHrefs)).toEqual(new Set(RETAINED));

  // Directory has strictly 8 distinct cards and searching retired terms yields none
  await go(page, "/calculators");
  const cards = page.locator("[data-calc-directory] a[href^='/calculators/']");
  await expect(cards).toHaveCount(8);
  const hrefs = await cards.evaluateAll((els) => els.map((e) => new URL((e as HTMLAnchorElement).href).pathname));
  expect(new Set(hrefs)).toEqual(new Set(RETAINED));

  await page.getByLabel("Search calculators").fill("EMI");
  await expect(cards).toHaveCount(0);
  await page.getByLabel("Search calculators").fill("");

  // Mobile + desktop verification: every retained card opens a live calculator with no lead wall or numbers in URL
  for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(vp);
    for (const url of RETAINED) {
      await go(page, url);
      await expect(page.locator("[data-calc-runner] form input").first()).toBeVisible();
      await expect(page.getByText("Result", { exact: true })).toBeVisible();
      const ctaHref = await page.getByRole("link", { name: "Talk to an expert" }).getAttribute("href");
      expect(ctaHref).not.toMatch(/₹|\d{4,}/);
    }
  }

  // Live GST round-trip test in browser
  await go(page, "/calculators/gst-calculator");
  await page.locator("#f-amount").fill("1000");
  await expect(page.getByText("₹1,180")).toBeVisible();
  await page.locator("#f-mode").selectOption("inclusive");
  await page.locator("#f-amount").fill("1180");
  await expect(page.getByText("₹1,000").first()).toBeVisible();

  // Sitemap lists the 8 retained tools and omits all 16 retired URLs
  const sm = await (await request.get("/sitemap.xml")).text();
  for (const u of RETAINED) expect(sm).toContain(u);
  for (const u of RETIRED) expect(sm).not.toContain(u);

  // Public search endpoint returns no retired calculator links
  const apiRes = await (await request.get("/api/v1/services?q=emi")).json();
  expect(JSON.stringify(apiRes)).not.toContain("/calculators/");

  // Every retired URL returns HTTP 404
  for (const u of RETIRED) {
    const res = await request.get(u);
    expect(res.status(), `${u} should be retired (404)`).toBe(404);
  }
});

test("floating CORE widget opens on home without hero card duplication", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await go(page, "/");
  await expect(page.getByLabel("Ask CORE what your business needs")).toHaveCount(0);
  await expect(page.getByText(/Placeholder for verified client quote/i)).toHaveCount(0);

  // Ask CORE is omitted from header and present as floating widget on Home
  await expect(page.locator("header").getByRole("button", { name: "Ask CORE" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ask CORE" })).toHaveCount(1);
  await page.getByRole("button", { name: "Ask CORE" }).click();
  const dlg = page.getByRole("dialog", { name: "CORE assistant" });
  await expect(dlg).toBeVisible();
  await dlg.getByPlaceholder("Type your message").fill("I need GST registration");
  await dlg.getByRole("button", { name: "Send" }).click();
  await expect(dlg.getByText(/Rule-based/).first()).toBeVisible();
  await expect(dlg.getByRole("link", { name: "GST Registration" }).first()).toBeVisible();
});

test("desktop footer fits cleanly at 1366x536 and Ask CORE never overlaps footer content", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 536 });
  await go(page, "/");
  await page.evaluate(() => {
    const ftr = document.querySelector("footer")!;
    const frTop = ftr.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, frTop - 73);
  });
  await page.waitForTimeout(150);
  const metrics = await page.evaluate(() => {
    const hdr = document.querySelector("header")!.getBoundingClientRect();
    const ftr = document.querySelector("footer")!;
    const fr = ftr.getBoundingClientRect();
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Ask CORE"));
    const br = btn!.getBoundingClientRect();
    const hits = [...ftr.querySelectorAll("a, p, img, svg")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && !(br.right <= r.left || br.left >= r.right || br.bottom <= r.top || br.top >= r.bottom);
    });
    const headings = ["Services", "Company", "Contact"].map((t) =>
      [...ftr.querySelectorAll("h2")].find((h) => h.textContent?.trim() === t)!.getBoundingClientRect().top,
    );
    return { footerBottom: fr.bottom, footerHeight: fr.height, headerBottom: hdr.bottom, overlapCount: hits.length, headings };
  });
  expect(metrics.footerHeight).toBeLessThanOrEqual(463);
  expect(metrics.footerBottom).toBeLessThanOrEqual(537);
  expect(metrics.headerBottom).toBeLessThanOrEqual(80);
  expect(metrics.overlapCount).toBe(0);
  expect(Math.max(...metrics.headings) - Math.min(...metrics.headings)).toBeLessThanOrEqual(1);

  // Mobile footer accordions closed by default and toggle cleanly
  await page.setViewportSize({ width: 390, height: 844 });
  const srvBtn = page.locator("footer button[aria-controls='footer-services']");
  const cmpBtn = page.locator("footer button[aria-controls='footer-company']");
  await expect(srvBtn).toHaveAttribute("aria-expanded", "false");
  await expect(cmpBtn).toHaveAttribute("aria-expanded", "false");
  await srvBtn.click();
  await expect(srvBtn).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#footer-services")).toBeVisible();
});

test("homepage CTA buttons are keyboard-focusable and activate cleanly", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await go(page, "/");
  const getStarted = page.locator("main").getByRole("link", { name: "Get Started" }).first();
  await getStarted.focus();
  await expect(getStarted).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/contact$/);
});

test("legacy URLs redirect to the new pages", async ({ page }) => {
  await page.goto("/services/trademark-ip");
  await expect(page).toHaveURL(/\/services\/finance-accounting-compliance\/trademark-assistance$/);
});

test("API: services search, limit clamping, and validation errors", async ({ request }) => {
  const s = await (await request.get("/api/v1/services?q=gst")).json();
  expect(s.data.map((x: { slug: string }) => x.slug)).toContain("gst-registration");
  const neg = await (await request.get("/api/v1/services?limit=-2")).json();
  expect(neg.data.length).toBe(1);
  expect((await request.get("/api/v1/services/not-a-service")).status()).toBe(404);
  const c = await request.post("/api/v1/core/chat", { data: { message: "" } });
  expect(c.status()).toBe(422);
});

test("intro video plays once per tab session on Home, skips cleanly, and stays clear on refresh and back", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "no-preference", viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  // Direct visit to another page is not blocked and does not dismiss Home's intro
  await page.goto("/services");
  await expect(page.getByRole("dialog", { name: "NexCore introduction" })).toHaveCount(0);

  // First visit to Home plays intro in this tab session
  await page.locator('header a[href="/"]').first().click();
  await expect(page).toHaveURL(/\/$/);
  const intro = page.getByRole("dialog", { name: "NexCore introduction" });
  await expect(intro).toBeVisible();
  const skip = page.getByRole("button", { name: "Skip intro" });
  await expect(skip).toBeFocused();
  await skip.press("Enter");
  await expect(intro).toBeHidden();

  // Header works immediately after skipping
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Services" }).click();
  await expect(page.locator("#mega-services")).toBeVisible();

  // Refresh in the same tab does not replay intro
  await page.reload();
  await expect(page.getByRole("dialog", { name: "NexCore introduction" })).toHaveCount(0);

  // Back & forward do not replay intro
  await page.goBack();
  await expect(page).toHaveURL(/\/services/);
  await expect(page.getByRole("dialog", { name: "NexCore introduction" })).toHaveCount(0);

  await ctx.close();
});

test("intro works on mobile and mobile menu works immediately after skip", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "no-preference", viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto("/");
  const intro = page.getByRole("dialog", { name: "NexCore introduction" });
  await expect(intro).toBeVisible();
  await page.getByRole("button", { name: "Skip intro" }).click();
  await expect(intro).toBeHidden();

  await page.getByRole("button", { name: "Menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Mobile menu" });
  await expect(drawer).toBeVisible();
  await drawer.getByRole("button", { name: "Close menu" }).click();
  await expect(drawer).toBeHidden();
  await ctx.close();
});

test("intro is skipped for reduced motion", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("dialog", { name: "NexCore introduction" })).toHaveCount(0);
});

test("header height, width, alignment, and main content never jump across scroll threshold", async ({ page }) => {
  test.setTimeout(60_000);
  const measure = () =>
    page.evaluate(() => {
      const hdr = document.querySelector("header")!;
      const navRow = document.querySelector("header > div:last-of-type")!;
      const logo = document.querySelector('header a[href="/"] img')!;
      const main = document.querySelector("main")!;
      const hr = hdr.getBoundingClientRect();
      const nr = navRow.getBoundingClientRect();
      const lr = logo.getBoundingClientRect();
      const mr = main.getBoundingClientRect();
      return {
        scrollY: window.scrollY,
        h: { top: hr.top, left: hr.left, width: hr.width, height: hr.height },
        nav: { top: nr.top, bottom: nr.bottom, height: nr.height },
        logo: { left: lr.left, width: lr.width, height: lr.height },
        mainDocTop: mr.top + window.scrollY,
      };
    });

  for (const width of [390, 1023, 1024, 1025, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/", "/services"]) {
      await go(page, path);
      const y0 = await measure();
      for (const y of [20, 30, 120, 500, 0]) {
        await page.evaluate((pos) => window.scrollTo(0, pos), y);
        await page.waitForTimeout(80);
        const cur = await measure();
        expect(cur.h.left, `${path}@${width} y=${y} left`).toBe(y0.h.left);
        expect(cur.h.width, `${path}@${width} y=${y} width`).toBe(y0.h.width);
        expect(cur.h.height, `${path}@${width} y=${y} height`).toBe(y0.h.height);
        expect(cur.logo.height, `${path}@${width} y=${y} logo height`).toBe(y0.logo.height);
        expect(cur.logo.left, `${path}@${width} y=${y} logo left`).toBe(y0.logo.left);
        expect(cur.mainDocTop, `${path}@${width} y=${y} mainDocTop`).toBe(y0.mainDocTop);
        if (y >= 120) {
          expect(cur.nav.top, `${path}@${width} y=${y} sticky nav top`).toBe(0);
          expect(cur.nav.bottom, `${path}@${width} y=${y} sticky nav bottom`).toBeLessThanOrEqual(80);
        }
      }
    }
  }

  // Dropdowns + scroll check on desktop
  await page.setViewportSize({ width: 1440, height: 800 });
  await go(page, "/");
  const srv = page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Services" });
  await srv.click();
  await expect(page.locator("#mega-services")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.scrollTo(0, 300));
  const afterDropdown = await measure();
  expect(afterDropdown.nav.top).toBe(0);

  // Mobile drawer + scroll check
  await page.setViewportSize({ width: 390, height: 844 });
  await go(page, "/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Close menu" }).click();
  await page.evaluate(() => window.scrollTo(0, 300));
  const afterDrawer = await measure();
  expect(afterDrawer.nav.top).toBe(0);
  expect(afterDrawer.mainDocTop).toBe(73);
});

test("footer legal links navigate same-origin from home and nested service page with reload and back, without Refund Policy or navbar Pricing", async ({ page }) => {
  test.setTimeout(60_000);
  const legalTargets = [
    { name: "Privacy", path: "/privacy", heading: "Privacy Policy" },
    { name: "Terms", path: "/terms", heading: "Terms of Service" },
  ];
  const origins = ["/", "/services/finance-accounting-compliance/gst-registration"];

  for (const startPath of origins) {
    await go(page, startPath);
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Pricing", exact: true })).toHaveCount(0);
    await expect(page.locator("footer").getByRole("link", { name: "Refund Policy", exact: true })).toHaveCount(0);

    for (const target of legalTargets) {
      await go(page, startPath);
      const startUrl = new URL(page.url());
      const link = page.locator('footer nav[aria-label="Legal and page navigation"]').getByRole("link", { name: target.name, exact: true });
      await expect(link).toHaveAttribute("href", target.path);
      expect(await link.getAttribute("target")).toBeNull();

      await Promise.all([
        page.waitForURL((url) => url.pathname === target.path),
        link.click(),
      ]);

      const afterClickUrl = new URL(page.url());
      expect(afterClickUrl.origin).toBe(startUrl.origin);
      expect(afterClickUrl.pathname).toBe(target.path);
      await expect(page.locator("header")).toBeVisible();
      await expect(page.locator("footer")).toBeVisible();
      await expect(page.locator("main h1")).toHaveText(target.heading);
      await expect(page.locator("main")).toContainText("Pre-publication notice — approved text pending migration");

      await Promise.all([
        page.waitForURL((url) => url.pathname === startPath),
        page.goBack(),
      ]);
      const backUrl = new URL(page.url());
      expect(backUrl.origin).toBe(startUrl.origin);
      expect(backUrl.pathname).toBe(startPath);
    }
  }

  for (const target of legalTargets) {
    const directRes = await page.goto(target.path + "?nointro");
    expect(directRes?.status()).toBe(200);
    await expect(page.locator("main h1")).toHaveText(target.heading);
    const reloadRes = await page.reload();
    expect(reloadRes?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe(target.path);
    await expect(page.locator("main h1")).toHaveText(target.heading);
  }

  const removedRes = await page.goto("/refund-policy?nointro");
  expect(removedRes?.status()).toBe(404);
});
