import Link from "next/link";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Directory } from "@/features/pricing/components/Directory";
import { Calculator } from "@/features/pricing/components/Calculator";
import { PricingEnhancer } from "@/features/pricing/components/PricingEnhancer";
import { getPricing } from "@/server/pricing/pricing-repository";
import { calculate, effectiveStatus } from "@/features/pricing/lib/engine";
import { FEE_STATUS, inr, shortDate } from "@/features/pricing/lib/format";
import { PRICING_DISCLAIMER } from "@/config/pricing/settings";
import { REGION_PAGES } from "@/config/pricing/international";

export const metadata: Metadata = {
  title: "Transparent pricing",
  description: "Government fees at actuals, NexCore's professional fee upfront and GST shown separately, for company registration, GST, income tax, trademarks, licences and accounting.",
  alternates: { canonical: "/transparent-pricing" },
};

function Receipt({ data }: { data: Awaited<ReturnType<typeof getPricing>> }) {
  const svc = data.services.find((x) => x.slug === "trademark-registration");
  if (!svc) return null;
  const b = calculate(svc, { applicantType: "special", classes: 1, filingMode: "e" }, data.data);
  const gov = b.lines.find((l) => l.kind === "government");
  return (
    <figure className="relative mx-auto w-full max-w-md">
      <div className="rounded-[6px] border border-sage/50 bg-moss p-6 text-parchment">
        <div className="flex items-center justify-between text-sm"><span className="font-semibold">Trademark registration</span>
          <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-sage/60 bg-olive px-2.5 py-0.5 text-xs font-semibold text-parchment"><span aria-hidden className="size-1.5 rounded-full bg-sage" />{b.status === "verified" ? "Verified" : "Estimated"}</span></div>
        <p className="mt-1 text-xs text-sage-pale">Individual · 1 class · e-filing</p>
        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex justify-between"><dt className="text-parchment/85">Government fee<span className="block text-xs text-sage-pale">IP India{gov?.lastVerified ? ` · verified ${shortDate(gov.lastVerified)}` : ""}</span></dt><dd className="num font-semibold">{inr(b.totals.governmentKnown)}</dd></div>
          <div className="flex justify-between"><dt className="text-parchment/85">NexCore professional fee</dt><dd className="num font-semibold">{inr(b.totals.professional)}</dd></div>
          <div className="flex justify-between"><dt className="text-parchment/85">GST on our fee (18%)</dt><dd className="num font-semibold">{inr(b.totals.tax)}</dd></div>
          <div className="flex justify-between"><dt className="text-parchment/85">Hidden charges</dt><dd className="num font-semibold">₹0</dd></div>
        </dl>
        <div className="mt-5 flex items-end justify-between border-t border-dashed border-sage/50 pt-4">
          <span className="text-sm text-sage-pale">Total payable</span><span className="num text-4xl font-extrabold text-parchment">{inr(b.totals.total)}</span>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-sage-pale">A real calculation from our live fee data</figcaption>
    </figure>
  );
}

const FORMULA = [
  { k: "Government fee", d: "Paid to the authority, at actuals" },
  { k: "Professional fee", d: "NexCore's fee, ₹2,000 per defined service" },
  { k: "Third-party charges", d: "Only when needed, e.g. DSC or stamp paper" },
  { k: "GST", d: "18% on our professional fee" },
];

export default async function TransparentPricingPage() {
  const p = await getPricing();
  const now = new Date();
  const counts = { verified: 0, pending: 0, needs_review: 0, unknown: 0 };
  for (const f of Object.values(p.data.fees)) counts[effectiveStatus(f, now).status]++;
  const scope = p.data.professional["in-standard"];
  return (
    <div id="pricing-root">
      <section className="page-hero surface-grid surface-grid-fade border-b border-dline">
        <div className="container-x section-hero-y grid items-center gap-10 lg:gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-[4px] border border-sage/50 bg-olive/45 px-3 py-1 text-sm text-parchment"><span aria-hidden className="size-1.5 rounded-full bg-sage" />Transparent pricing</p>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">Government Fees at Actuals. <span className="text-sage">Professional Fees Upfront.</span> No Hidden Charges.</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-sage-pale">Know the exact split between statutory government fees and NexCore&apos;s upfront professional fee before you engage us.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg"><a href="#calculator" data-calc-open="private-limited-company">Calculate your price</a></Button>
              <Button asChild variant="outlineLight" size="lg"><a href="#directory-title">Browse services</a></Button>
            </div>
          </div>
          <Receipt data={p} />
        </div>
      </section>

      <section aria-labelledby="how-title" className="container-x section-y">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-end">
          <div>
            <h2 id="how-title" className="text-3xl font-extrabold tracking-tight sm:text-4xl">Four parts. Every time.</h2>
            <p className="mt-3 text-muted">Each part is shown on its own line, on every card, calculation and quotation.</p>
          </div>
          <ol className="grid overflow-hidden rounded-[6px] border border-sage bg-bone sm:grid-cols-2 lg:grid-cols-4">
            {FORMULA.map((f, i) => (
              <li key={f.k} className="border-b border-sage p-5 sm:[&:nth-child(odd)]:border-r lg:border-b-0 lg:border-r lg:last:border-r-0">
                <p className="num text-sm font-bold text-olive">{i === 0 ? "" : "+ "}{f.k}</p>
                <p className="mt-1.5 text-sm text-muted">{f.d}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-[6px] border border-sage bg-bone p-6">
            <h3 className="text-lg font-bold">What the {inr(scope?.amount ?? null)} professional fee covers</h3>
            <ul className="mt-4 space-y-2.5 text-sm">{scope?.scope.map((x) => <li key={x} className="flex gap-2.5"><span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-olive" />{x}</li>)}</ul>
            <p className="mt-4 text-sm text-muted">One fee per defined service, never multiplied by the documents inside it. Bigger work is marked <strong className="text-ink">Custom quote</strong>; accounting and international work have their own packages.</p>
          </div>
          <div className="rounded-[6px] border border-sage bg-bone p-6">
            <h3 className="text-lg font-bold">How we label government fees</h3>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              {(["verified", "pending", "needs_review", "unknown"] as const).map((k) => (
                <div key={k} className="rounded-[4px] border border-sage/70 bg-parchment p-3">
                  <dt className="flex items-center gap-2 text-sm font-semibold text-ink"><span aria-hidden className={`size-2 rounded-full ${{ verified: "bg-success", pending: "bg-brass", needs_review: "bg-brass", unknown: "bg-muted" }[k]}`} />{FEE_STATUS[k].label}</dt>
                  <dd className="mt-1 text-xs text-muted">{{ verified: "Read on the official source; date shown.", pending: "Awaiting a check on the official source.", needs_review: "A change was reported, or a check is due.", unknown: "Never shown as ₹0. Confirmed in your quote." }[k]}<span className="num mt-1 block text-lg font-bold text-ink">{counts[k]} fees</span></dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <Directory services={p.services} data={p.data} />
      <Calculator services={p.services} />

      <section aria-labelledby="intl-title" className="container-x section-y">
        <h2 id="intl-title" className="text-3xl font-extrabold tracking-tight sm:text-4xl">International bookkeeping</h2>
        <p className="mt-2 max-w-2xl text-muted">Separate prices that never include the Indian ₹2,000 fee.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {REGION_PAGES.filter((r) => r.region).map((r) => (
            <Link key={r.slug} href={`/${r.slug}`} className="rounded-[6px] border border-sage bg-bone p-5 transition-colors hover:border-olive hover:bg-sage-pale">
              <p className="font-bold text-ink">{r.title}</p><p className="mt-1 text-sm text-muted">{r.intro}</p>
            </Link>
          ))}
        </div>
        {p.source === "seed-file" && <p className="mt-10 text-xs text-muted">Development preview: prices come from the reviewed seed file, not the live database.</p>}
      </section>
      <div className="border-t border-sage bg-parchment"><p className="container-x py-6 text-xs text-muted">{PRICING_DISCLAIMER} Penalties, interest and tax payable are never shown as filing fees; GST on reimbursed government fees follows a qualified tax professional&apos;s review.</p></div>
      <PricingEnhancer rootId="pricing-root" data={{ services: p.services, data: p.data }} />
    </div>
  );
}
