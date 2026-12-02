import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CalculatorRunner from "@/features/calc/components/CalculatorRunner";
import { CALCULATORS, getCalc } from "@/features/calc/lib/calculators";
import { CATEGORIES } from "@/features/calc/lib/types";
import { COMPANY } from "@/config/site";

export const dynamicParams = false;
export const generateStaticParams = () => CALCULATORS.map((c) => ({ slug: c.slug }));
type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = getCalc((await params).slug);
  if (!c) return {};
  const title = `${c.title}: free online calculator`;
  return { title, description: c.short, keywords: c.keywords, alternates: { canonical: `/calculators/${c.slug}` },
    openGraph: { title, description: c.short, url: `/calculators/${c.slug}`, type: "website" } };
}

export default async function CalculatorPage({ params }: P) {
  const c = getCalc((await params).slug);
  if (!c) notFound();
  const cat = CATEGORIES.find((x) => x.id === c.category)!;
  const sameCat = CALCULATORS.filter((x) => x.category === c.category && x.slug !== c.slug);
  const other = CALCULATORS.filter((x) => x.category !== c.category && x.slug !== c.slug);
  const related = [...sameCat, ...other].slice(0, 4);
  const site = COMPANY.url;
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "WebApplication", name: c.title, description: c.short, applicationCategory: "FinanceApplication", operatingSystem: "Any", url: `${site}/calculators/${c.slug}`, offers: { "@type": "Offer", price: "0", priceCurrency: "INR" } },
    { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Calculators", item: `${site}/calculators` }, { "@type": "ListItem", position: 2, name: c.title }] },
  ] };
  const ratesNeedCheck = c.sources?.some((s) => /FY 2025-26|2025/.test(s.effective ?? ""));
  return (
    <div className="calc-hub">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <section className="page-hero surface-grid surface-grid-fade border-b border-dline">
        <div className="container-x section-hero-y">
          <nav className="text-sm text-sage-pale" aria-label="Breadcrumb"><Link href="/calculators" className="hover:text-bone">Calculators</Link><span className="mx-1.5">/</span>{cat.label}</nav>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">{c.title}</h1>
          <p className="mt-3 max-w-2xl text-lg text-sage-pale">{c.short}</p>
        </div>
      </section>
      <div className="container-x section-y-tight">
        {ratesNeedCheck && (
          <p className="mb-5 rounded-[6px] border border-brass bg-bone px-4 py-3 text-sm text-ink">
            Rates in this calculator were set for an earlier financial year and are awaiting re-verification for the current year. Use the result as an estimate and confirm with a professional before filing.
          </p>
        )}
        <div data-calc-runner={c.slug}><CalculatorRunner slug={c.slug} /></div>
        {(c.taxInfo || !!c.sources?.length) && (
          <div className="mt-8 space-y-2 rounded-[6px] border border-sage bg-bone p-4 text-xs text-muted">
            {c.taxInfo && (
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-ink">
                <p><span className="font-semibold">Applicable period: </span>{c.taxInfo.period}</p>
                <p><span className="font-semibold">Last reviewed: </span>{c.taxInfo.reviewed}</p>
              </div>
            )}
            {!!c.sources?.length && (
              <p>
                <span className="font-semibold text-ink">Official source{c.sources.length > 1 ? "s" : ""}: </span>
                {c.sources.map((s, i) => (
                  <span key={s.label}>{i ? " · " : ""}{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-olive underline underline-offset-2 hover:text-moss">{s.label}</a> : s.label}{s.effective ? ` (${s.effective})` : ""}</span>
                ))}
              </p>
            )}
            {c.taxInfo?.unsupported && (
              <p><span className="font-semibold text-ink">Not supported: </span>{c.taxInfo.unsupported}</p>
            )}
          </div>
        )}
        {!!related.length && (
          <section className="mt-12">
            <h2 className="mb-4 text-lg font-bold">Related calculators</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((r) => <Link key={r.slug} href={`/calculators/${r.slug}`} className="card p-4 text-sm font-semibold text-ink hover:border-olive hover:bg-sage-pale">{r.title} →</Link>)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
