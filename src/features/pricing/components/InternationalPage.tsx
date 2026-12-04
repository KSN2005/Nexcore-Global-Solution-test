import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/layout/PageHero";
import { REGION_PAGES, type InternationalPackage } from "@/config/pricing/international";
import { CONTACT_FOR_PRICING, isPackagePriceApproved } from "@/features/pricing/lib/approval";
import { getPricing } from "@/server/pricing/pricing-repository";
import { PRICING_DISCLAIMER } from "@/config/pricing/settings";

const REGION_NAME = { us: "United States", canada: "Canada", uae: "UAE" } as const;

function price(p: InternationalPackage) {
  return p.currency === "USD" ? `US$${p.startingAmount.toLocaleString("en-US")}` : `₹${p.startingAmount.toLocaleString("en-IN")}`;
}

export async function InternationalPage({ slug }: { slug: (typeof REGION_PAGES)[number]["slug"] }) {
  const page = REGION_PAGES.find((r) => r.slug === slug)!;
  const { international, data } = await getPricing();
  const pkgs = international.filter((p) => page.region === null ? true : page.region === "uae-vat" ? p.key === "uae-bookkeeping-vat" : p.region === page.region);
  const contact = `/contact?topic=${encodeURIComponent("International accounting")}&message=${encodeURIComponent(`I'd like a bookkeeping quote (${page.title}).`)}#enquire`;
  return (
    <>
      <PageHero title={page.title} intro={page.intro}
        breadcrumb={<><Link href="/transparent-pricing" className="underline underline-offset-4">Transparent pricing</Link> / {page.title}</>} />
      <div className="container-x section-y">
        {page.region === null && (
          <nav aria-label="Regions" className="mb-8 flex flex-wrap gap-2 text-sm">
            {REGION_PAGES.filter((r) => r.region).map((r) => <Link key={r.slug} href={`/${r.slug}`} className="rounded-[4px] border border-sage px-3 py-1.5 font-semibold text-olive hover:bg-sage-pale">{r.title.replace("Bookkeeping for ", "")}</Link>)}
          </nav>
        )}
        <div className="grid gap-5 md:grid-cols-2">
          {pkgs.map((p) => {
            const approved = isPackagePriceApproved(p, data.tax).approved;
            return (
              <article key={p.key} className="flex flex-col rounded-[6px] border border-sage bg-bone p-6">
                <p className="text-sm text-muted">{REGION_NAME[p.region]}</p>
                <h2 className="mt-1 text-2xl font-bold">{p.name}</h2>
                {approved ? (
                  <>
                    <p className="mt-4"><span className="text-sm text-muted">Starting at </span><span className="num text-4xl font-extrabold">{price(p)}</span></p>
                    <p className="mt-1 text-sm text-muted">
                      {p.currency === "USD" ? `Priced in US dollars${p.region === "canada" ? " (USD, not CAD)" : ""}.` : "Priced in Indian rupees (INR, not AED)."}{" "}
                      Billed {p.billingUnit}; includes up to {p.includedTransactions} transactions.
                      {p.region === "canada" && !p.offersLocalCurrencyQuote ? " CAD quotations are not offered at the moment." : ""}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-4"><span className="num text-2xl font-extrabold text-ink">{CONTACT_FOR_PRICING}</span></p>
                    <p className="mt-1 text-sm text-muted">
                      Billing schedule, included transactions, and regional quotation currency are confirmed after a short consultation.
                      {p.region === "canada" && !p.offersLocalCurrencyQuote ? " CAD quotations are not offered at the moment." : ""}
                    </p>
                  </>
                )}
                <h3 className="mt-5 text-sm font-semibold">Included</h3>
                <ul className="mt-2 space-y-1.5 text-sm">{p.scope.map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{x}</li>)}</ul>
                <h3 className="mt-5 text-sm font-semibold">Not included</h3>
                <ul className="mt-2 space-y-1.5 text-sm text-muted">{p.excludes.map((x) => <li key={x} className="flex gap-2"><Minus className="mt-0.5 size-4 shrink-0" aria-hidden />{x}</li>)}</ul>
                {p.integrations && <p className="mt-5 text-sm text-muted">Works with {p.integrations.join(", ")}.</p>}
                <div className="mt-auto pt-6"><Button asChild><Link href={contact}>{approved ? "Get a quote" : CONTACT_FOR_PRICING}</Link></Button></div>
              </article>
            );
          })}
        </div>
        <p className="mt-8 max-w-3xl text-sm text-muted">International packages are quoted separately from Indian domestic engagements and Indian statutory government fees. Taxes in your country, filings with your tax authority and any audit work are quoted separately where we offer them. {PRICING_DISCLAIMER}</p>
      </div>
    </>
  );
}
