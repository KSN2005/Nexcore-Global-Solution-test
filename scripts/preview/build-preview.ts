/**
 * Builds the hosted live preview from the real, running site.
 *   npm run build && npm start      (in another terminal)
 *   npx tsx scripts/preview/build-preview.ts
 * Output: preview-dist/ (index.html, pages.json, catalogue.json, intro files),
 * published as a claude.ai artifact. Every page is the server-rendered HTML of the
 * real app; preview.js adds hash navigation, menus, CORE demo and edit mode.
 */
import fs from "node:fs";
import path from "node:path";
import { allServices, DIVISIONS } from "../../src/config/catalogue";

const BASE = process.env.SITE_URL || "http://localhost:3000";
const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(ROOT, "preview-dist");
const EXTRA = ["/calculators", "/resources", "/login"];
const ALIASES: Record<string, string> = { "/pricing": "/transparent-pricing", "/packages": "/transparent-pricing", "/company": "/about" };

export const routeName = (p: string) => (p === "/" ? "home" : p.replace(/^\//, "").replace(/\/$/, "").replace(/\//g, "--"));

const between = (s: string, a: string, b: string, last = false) => {
  const i = s.indexOf(a); const j = last ? s.lastIndexOf(b) : s.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error(`markers not found: ${a} … ${b}`);
  return s.slice(i, j + b.length);
};

function svgDataUri(publicPath: string) {
  const file = path.join(ROOT, "public", decodeURIComponent(publicPath));
  return "data:image/svg+xml;base64," + fs.readFileSync(file).toString("base64");
}

function clean(html: string, pages: Set<string>) {
  let h = html
    .replace(/<script\b[\s\S]*?<\/script>/g, "")
    .replace(/<div role="status" class="bg-amber-50[\s\S]*?<\/p><\/div>/, "")           // dev-only DB banner
    .replace(/<!--[\s\S]*?-->/g, "");
  // images: inline the official SVG logo files
  h = h.replace(/<img\b([^>]*)>/g, (_m, attrs: string) => {
    let a = attrs.replace(/\s(srcSet|srcset|sizes)="[^"]*"/g, "");
    a = a.replace(/\ssrc="([^"]*)"/, (_s, src: string) => {
      const u = src.startsWith("/_next/image") ? decodeURIComponent(new URL(src.replace(/&amp;/g, "&"), BASE).searchParams.get("url")!) : src;
      return u.endsWith(".svg") ? ` src="${svgDataUri(u)}"` : ` src="${u}"`;
    });
    return `<img${a.replace(/\sloading="lazy"/, "")}>`;
  });
  // links: internal paths → hash routes; queries kept in data-q for prefilling forms
  h = h.replace(/href="(\/[^"]*)"/g, (m, href: string) => {
    if (href.startsWith("/_next") || href.startsWith("/assets")) return m;
    const [pathPart, q = ""] = href.replace(/&amp;/g, "&").split("?");
    const clean = ALIASES[pathPart] ?? pathPart.split("#")[0];
    const name = routeName(clean);
    if (!pages.has(name)) return m;
    return `href="#${name}"${q ? ` data-q="${q.replace(/"/g, "&quot;")}"` : ""}`;
  });
  return h.replace(/href="#(main|enquire|consultation)"/g, 'href="#$1" data-anchor="$1"');
}

async function main() {
  const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
  const routes = [...new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname.replace(/\/$/, "") || "/").concat(EXTRA))];
  const names = new Set(routes.map(routeName));
  const pages: Record<string, { path: string; title: string; html: string }> = {};
  let chrome = { header: "", footer: "" };
  for (const r of routes) {
    const res = await fetch(BASE + r);
    if (!res.ok) throw new Error(`${r}: HTTP ${res.status}`);
    const html = await res.text();
    const title = (html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "NexCore").replace(/&amp;/g, "&");
    const main = between(html, '<main id="main"', "</main>", true);
    const inner = main.slice(main.indexOf(">") + 1, -"</main>".length);
    pages[routeName(r)] = { path: r, title, html: clean(inner, names) };
    if (r === "/") chrome = { header: clean(between(html, "<header", "</header>"), names), footer: clean(between(html, "<footer", "</footer>"), names) };
  }

  // Tailwind CSS from the production build, minus the self-hosted font files (Google Fonts is used in the preview).
  const cssDir = path.join(ROOT, ".next/static/chunks");
  const homeHtml = await (await fetch(BASE + "/")).text();
  const cssFiles = [...homeHtml.matchAll(/href="\/_next\/static\/chunks\/([^"]+\.css)"/g)].map((m) => m[1]);
  const css = cssFiles.map((f) => fs.readFileSync(path.join(cssDir, f), "utf8")).join("\n").replace(/@font-face\{[^}]*\}/g, "");

  const catalogue = {
    services: allServices().map((s) => ({ slug: s.slug, name: s.name, summary: s.summary, division: s.division, divisionName: s.divisionName, regulated: s.regulated })),
    divisions: DIVISIONS.map((d) => ({ slug: d.slug, name: d.name, short: d.short })),
  };

  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const tpl = fs.readFileSync(path.join(import.meta.dirname, "index.template.html"), "utf8");
  const page = tpl
    .replace("/*TAILWIND*/", () => css)
    .replace("/*PREVIEW_CSS*/", () => fs.readFileSync(path.join(import.meta.dirname, "preview.css"), "utf8"))
    .replace("<!--HEADER-->", () => chrome.header)
    .replace("<!--FOOTER-->", () => chrome.footer)
    .replace("<!--HOME-->", () => pages.home.html)
    .replace("/*PREVIEW_JS*/", () => fs.readFileSync(path.join(import.meta.dirname, "preview.js"), "utf8"))
    .replace("__BUILT__", new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC");
  fs.writeFileSync(path.join(OUT, "index.html"), page);
  fs.writeFileSync(path.join(OUT, "pages.json"), JSON.stringify(pages));
  fs.writeFileSync(path.join(OUT, "catalogue.json"), JSON.stringify(catalogue));
  // the hero 3D scene: the same module the website uses, bundled for the static preview
  const esbuild = await import("esbuild");
  await esbuild.build({ entryPoints: [path.join(ROOT, "src/features/home/hero3d/scene.ts")], bundle: true, minify: true,
    format: "iife", globalName: "NexHero3D", target: "es2020", outfile: path.join(OUT, "hero3d.js"), logLevel: "warning" });
  await esbuild.build({ entryPoints: [path.join(ROOT, "scripts/preview/pricing-entry.ts")], bundle: true, minify: true,
    format: "iife", globalName: "NexPricing", target: "es2020", outfile: path.join(OUT, "pricing.js"), logLevel: "warning",
    alias: { "@": path.join(ROOT, "src") } });
  await esbuild.build({ entryPoints: [path.join(ROOT, "scripts/preview/core-entry.ts")], bundle: true, minify: true,
    format: "iife", globalName: "NexCoreAI", target: "es2020", outfile: path.join(OUT, "core.js"), logLevel: "warning", alias: { "@": path.join(ROOT, "src") } });
  await esbuild.build({ entryPoints: [path.join(ROOT, "scripts/preview/calc-entry.tsx")], bundle: true, minify: true, jsx: "automatic",
    format: "iife", globalName: "NexCalc", target: "es2020", outfile: path.join(OUT, "calc.js"), logLevel: "warning",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "@": path.join(ROOT, "src"), "next/link": path.join(ROOT, "scripts/preview/shims/next-link.tsx"), "next/dynamic": path.join(ROOT, "scripts/preview/shims/next-dynamic.tsx") } });
  for (const [src, dst] of [["nexcore-intro-720.mp4", "intro-720.mp4"], ["nexcore-intro-360.mp4", "intro-360.mp4"], ["nexcore-intro-poster.jpg", "intro-poster.jpg"]])
    fs.copyFileSync(path.join(ROOT, "public/assets/intro", src), path.join(OUT, dst));
  for (const f of ["avatar-talk.mp4", "avatar-still.jpg"]) fs.copyFileSync(path.join(ROOT, "public/core", f), path.join(OUT, f));
  const size = (f: string) => (fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0) + " KB";
  console.log(`${Object.keys(pages).length} pages | index.html ${size("index.html")} | pages.json ${size("pages.json")}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
