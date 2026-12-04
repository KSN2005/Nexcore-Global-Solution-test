/**
 * Progressive enhancement for /transparent-pricing: directory filters and the live
 * calculator. Framework-free so the website (React) and the hosted preview run the
 * same code. Totals shown here are estimates; payable amounts are recalculated on the
 * server when a quotation is created.
 */
import { calculate, type EngineData } from "@/features/pricing/lib/engine";
import { CONTACT_FOR_PRICING, isServicePriceApproved } from "@/features/pricing/lib/approval";
import { FEE_STATUS, inr, shortDate } from "@/features/pricing/lib/format";
import type { Breakdown, FieldDef, Inputs, PricedService } from "@/features/pricing/lib/types";
import { CATEGORIES } from "@/config/pricing/services";

export type PricingUIData = { services: PricedService[]; data: EngineData };
export type PricingUIOptions = {
  openCore?: (q: string) => void;
  contactHref?: (topic: string, message: string) => string;
  initialService?: string | null;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const safeHref = (u: string) => (/^https?:\/\//i.test(u.trim()) ? esc(u.trim()) : "");
const TOPIC: Record<string, string> = { A: "Company or LLP registration", B: "ROC compliance", C: "GST", D: "Income tax", E: "Licences and registrations", F: "Licences and registrations", G: "Licences and registrations", H: "Accounting and bookkeeping" };
const PAGE = 24;

export function enhancePricing(root: HTMLElement, d: PricingUIData, opts: PricingUIOptions = {}) {
  const off: (() => void)[] = [];
  const on = (el: EventTarget, ev: string, fn: EventListener) => { el.addEventListener(ev, fn); off.push(() => el.removeEventListener(ev, fn)); };

  // ---------------- directory ----------------
  const dir = root.querySelector<HTMLElement>("[data-pricing-directory]");
  if (dir) {
    const cards = [...dir.querySelectorAll<HTMLElement>("[data-card]")];
    const controls = [...dir.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-filter]")];
    const count = dir.querySelector<HTMLElement>("[data-count]");
    const more = dir.querySelector<HTMLButtonElement>("[data-more]");
    const empty = dir.querySelector<HTMLElement>("[data-empty]");
    let showAll = false;
    const apply = () => {
      const f: Record<string, string> = {};
      for (const c of controls) f[c.dataset.filter!] = c.value.trim().toLowerCase();
      const active = Object.values(f).some(Boolean);
      let n = 0;
      for (const card of cards) {
        const ds = card.dataset;
        const ok = (!f.q || f.q.split(/\s+/).every((w) => ds.search!.includes(w)))
          && (!f.category || ds.category!.toLowerCase() === f.category)
          && (!f.dept || ds.dept === f.dept)
          && (!f.state || ds.state === f.state)
          && (!f.billing || ds.billing === f.billing)
          && (!f.fee || ds.fee === f.fee)
          && (!f.applicant || ds.applicants!.split(" ").includes(f.applicant));
        if (ok) n++;
        card.hidden = !ok || (!active && !showAll && n > PAGE);
      }
      if (count) count.textContent = `${n} service${n === 1 ? "" : "s"}`;
      if (more) { more.hidden = active || showAll || n <= PAGE; more.textContent = `Show all ${n} services`; }
      if (empty) empty.hidden = n > 0;
    };
    for (const c of controls) on(c, c.tagName === "INPUT" ? "input" : "change", apply);
    const pills = [...dir.querySelectorAll<HTMLButtonElement>("[data-cat]")];
    const catInput = controls.find((c) => c.dataset.filter === "category");
    const setCat = (v: string) => { if (catInput) catInput.value = v; for (const b of pills) b.setAttribute("aria-pressed", String(b.dataset.cat === v)); };
    for (const b of pills) on(b, "click", () => { setCat(b.dataset.cat!); apply(); });
    const reset = dir.querySelector("[data-reset]");
    if (reset) on(reset, "click", (e) => { e.preventDefault(); for (const c of controls) c.value = ""; setCat(""); apply(); });
    if (more) on(more, "click", () => { showAll = true; apply(); });
    apply();
  }

  // ---------------- calculator ----------------
  const calc = root.querySelector<HTMLElement>("[data-pricing-calculator]");
  let select: HTMLSelectElement | null = null;
  if (calc) {
    select = calc.querySelector<HTMLSelectElement>("select[name=service]");
    const fieldsBox = calc.querySelector<HTMLElement>("[data-calc-fields]")!;
    const out = calc.querySelector<HTMLElement>("[data-calc-output]")!;
    let inputs: Inputs = {};

    const fieldHtml = (f: FieldDef) => {
      const id = `calc-${f.name}`;
      const help = "help" in f && f.help ? `<span class="mt-1 block text-xs text-muted">${esc(f.help)}</span>` : "";
      if (f.kind === "select") {
        return `<label class="block text-sm" for="${id}"><span class="font-semibold text-ink">${esc(f.label)}</span>
          <select id="${id}" name="${f.name}" class="mt-1 h-11 w-full rounded-[4px] border border-olive/50 bg-bone px-3 text-ink focus:border-olive focus:outline-none">
          ${f.default === undefined ? `<option value="">Choose…</option>` : ""}${f.options.map((o) => `<option value="${esc(o.value)}"${o.value === f.default ? " selected" : ""}>${esc(o.label)}</option>`).join("")}</select>${help}</label>`;
      }
      if (f.kind === "number") {
        return `<label class="block text-sm" for="${id}"><span class="font-semibold text-ink">${esc(f.label)}${f.unit && f.unit !== "₹" ? ` (${esc(f.unit)})` : ""}</span>
          <span class="mt-1 flex items-center rounded-[4px] border border-olive/50 bg-bone focus-within:border-olive">${f.unit === "₹" ? `<span class="pl-3 text-muted">₹</span>` : ""}
          <input id="${id}" name="${f.name}" type="number" inputmode="numeric" ${f.min !== undefined ? `min="${f.min}"` : ""} ${f.max !== undefined ? `max="${f.max}"` : ""} step="${f.step ?? 1}" value="${f.default ?? ""}" class="num h-11 w-full rounded-[4px] bg-transparent px-3 text-ink outline-none"></span>${help}</label>`;
      }
      return `<label class="flex items-start gap-3 text-sm" for="${id}"><input id="${id}" name="${f.name}" type="checkbox" class="mt-1 size-4 accent-olive"${f.default ? " checked" : ""}>
        <span><span class="font-semibold">${esc(f.label)}</span>${help}</span></label>`;
    };

    const read = (s: PricedService) => {
      inputs = {};
      for (const f of s.fields ?? []) {
        const el = fieldsBox.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${f.name}"]`);
        if (!el) continue;
        if (f.kind === "toggle") inputs[f.name] = (el as HTMLInputElement).checked;
        else if (el.value !== "") inputs[f.name] = f.kind === "number" ? Number(el.value) : el.value;
      }
    };

    const lineHtml = (l: Breakdown["lines"][number], approved: boolean) => {
      const st = l.status ? FEE_STATUS[l.status] : null;
      const govVerified = l.kind === "government" && l.status === "verified" && l.amount !== null;
      const value = !approved && !govVerified
        ? (l.kind === "government" && l.amount === null ? "Subject to official verification" : CONTACT_FOR_PRICING)
        : l.amount === null
          ? (l.kind === "government" ? "Subject to official verification" : l.kind === "professional" ? "Custom quote" : "Quoted separately")
          : inr(l.amount);
      const safeEvidence = l.evidenceUrl ? safeHref(l.evidenceUrl) : "";
      const meta = [l.detail, st && l.kind === "government" ? (l.status === "verified" ? `Verified ${shortDate(l.lastVerified)}` : st.label) : "",
      safeEvidence ? `<a class="text-primary-text underline underline-offset-2" href="${safeEvidence}" target="_blank" rel="noopener noreferrer">Official source</a>` : ""].filter(Boolean);
      return `<div class="flex items-start justify-between gap-4 px-4 py-2.5"><div><p>${esc(l.label)}</p>${meta.length ? `<p class="text-xs text-muted">${meta.map((m) => m!.startsWith("<a") ? m : esc(m!)).join(" · ")}</p>` : ""}</div>
        <p class="num shrink-0 text-right font-semibold ${l.amount === null || (!approved && !govVerified) ? "max-w-[12rem] text-xs text-muted" : ""}">${esc(value)}</p></div>`;
    };

    const group = (title: string, lines: Breakdown["lines"], approved: boolean) =>
    lines.length ? `<div class="border-b border-sage"><p class="bg-parchment px-4 py-1.5 text-xs font-semibold text-muted">${esc(title)}</p>${lines.map((l) => lineHtml(l, approved)).join("")}</div>` : "";

    const render = () => {
      const s = d.services.find((x) => x.slug === select!.value);
      if (!s) { out.innerHTML = ""; return; }
      read(s);
      const b = calculate(s, inputs, d.data);
      const approval = isServicePriceApproved(s, b, d.data);
      const approved = approval.approved;
      const statusTitle = approved ? "Verified total" : CONTACT_FOR_PRICING;
      const statusNote = approved
        ? "Every government fee here was verified against its official source."
        : b.status === "incomplete"
          ? "Government fee subject to official verification. Final pricing is provided after confirmation."
          : "Published pricing awaits team verification and approval. Request a quote for an itemised breakdown.";
      const tone = approved ? "border-success/50 bg-bone" : "border-brass bg-bone";
      const totalLabel = approved ? "Total payable" : "Pricing";
      const totalValue = approved ? inr(b.totals.completeTotal) : CONTACT_FOR_PRICING;
      const summary = approved
        ? `Quote request: ${s.name}. ${b.assumptions.join("; ")}. Approved estimate: ${inr(b.totals.completeTotal)}.`
        : `Quote request: ${s.name}. ${CONTACT_FOR_PRICING}${b.assumptions.length ? ` (${b.assumptions.join("; ")})` : ""}.`;
      const href = opts.contactHref ? opts.contactHref(TOPIC[s.category], summary) : `/contact?topic=${encodeURIComponent(TOPIC[s.category])}&message=${encodeURIComponent(summary)}#enquire`;
      out.innerHTML = `
        <div class="rounded-[6px] border ${tone} px-4 py-3 text-sm" role="status"><p class="font-semibold text-ink">${esc(statusTitle)}</p><p class="text-muted">${esc(statusNote)}</p></div>
        <div class="mt-4 overflow-hidden rounded-[6px] border border-sage bg-bone text-sm">
          ${group("Government fees (paid to the authority at actuals)", b.lines.filter((l) => l.kind === "government"), approved)}
          ${group("NexCore professional fee", b.lines.filter((l) => l.kind === "professional"), approved)}
          ${group("Third-party charges", b.lines.filter((l) => l.kind === "third_party"), approved)}
          ${group("GST and taxes", b.lines.filter((l) => l.kind === "tax"), approved)}
          <div class="flex items-center justify-between gap-4 bg-sage-pale/60 px-4 py-3 text-ink"><p class="font-bold">${esc(totalLabel)}</p><p class="num text-xl font-extrabold">${esc(totalValue)}</p></div>
        </div>
        ${b.missing.length ? `<p class="mt-3 text-sm"><span class="font-semibold">Add to complete:</span> ${esc(b.missing.join(", "))}</p>` : ""}
        ${b.assumptions.length ? `<p class="mt-3 text-sm text-muted"><span class="font-semibold text-ink">Assumptions:</span> ${esc(b.assumptions.join("; "))}</p>` : ""}
        ${b.warnings.length ? `<ul class="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">${b.warnings.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
        <div class="mt-5 flex flex-wrap gap-2">
          <a href="${esc(href)}" data-calc-request class="inline-flex h-11 items-center rounded-[4px] bg-olive px-5 font-semibold text-parchment hover:bg-moss">Request this quote</a>
          <button type="button" data-core-ask="${esc(`How much does ${s.name.toLowerCase()} cost?`)}" class="inline-flex h-11 items-center rounded-[4px] border border-sage px-5 font-semibold text-olive hover:border-olive hover:bg-sage-pale">Talk to CORE</button>
        </div>
        <p class="mt-3 text-xs text-muted">${approved ? "Every figure shown above matches verified official sources and approved NexCore schedules." : "An enquiry is confirmed by a formal quotation from a NexCore professional."}</p>`;
    };

    const build = () => {
      const s = d.services.find((x) => x.slug === select!.value);
      fieldsBox.innerHTML = s?.fields?.length ? s.fields.map(fieldHtml).join("") : `<p class="text-sm text-muted">No details needed for this service.</p>`;
      const hint = calc.querySelector<HTMLElement>("[data-calc-category]");
      if (hint && s) hint.textContent = `${CATEGORIES[s.category].name} · ${s.authority}`;
      render();
    };
    if (opts.initialService && d.services.some((s) => s.slug === opts.initialService)) select!.value = opts.initialService;
    on(select!, "change", build);
    on(fieldsBox, "input", render);
    on(fieldsBox, "change", render);
    build();
  }

  // ---------------- buttons ----------------
  on(root, "click", (e) => {
    const t = e.target as HTMLElement;
    const open = t.closest<HTMLElement>("[data-calc-open]");
    if (open && select) {
      e.preventDefault(); e.stopPropagation();
      select.value = open.dataset.calcOpen!;
      select.dispatchEvent(new Event("change"));
      calc!.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      select.focus({ preventScroll: true });
      return;
    }
    const ask = t.closest<HTMLElement>("[data-core-ask]");
    if (ask && opts.openCore) { e.preventDefault(); e.stopPropagation(); opts.openCore(ask.dataset.coreAsk!); }
  });

  return () => off.forEach((f) => f());
}
