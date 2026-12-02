import Link from "next/link";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getService, listDivisions } from "@/server/repositories/service-repository";
import { allServices } from "@/config/catalogue";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Alert, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/layout/PageHero";
import { ContactForm } from "@/features/contact/components/ContactForm";
import { AskCoreButton } from "@/features/core/components/AskCoreButton";
import { COMPANY } from "@/config/site";
import { safeJsonLd } from "@/lib/utils/api";

export const revalidate = 300;
type P = { params: Promise<{ division: string; service: string }> };
export function generateStaticParams() { return allServices().map((s) => ({ division: s.division, service: s.slug })); }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await params; const s = await getService(p.service);
  if (!s) return {};
  return { title: s.name, description: s.summary, alternates: { canonical: `/services/${s.division}/${s.slug}` } };
}

export default async function ServiceDetailPage({ params }: P) {
  const p = await params;
  const s = await getService(p.service);
  if (!s) notFound();
  if (s.division !== p.division) permanentRedirect(`/services/${s.division}/${s.slug}`);
  const { divisions } = await listDivisions();
  const related = divisions.find((d) => d.slug === s.division)?.services.filter((r) => r.slug !== s.slug).slice(0, 6) ?? [];
  const ld = [
    { "@context": "https://schema.org", "@type": "Service", name: s.name, description: s.summary, provider: { "@type": "Organization", name: COMPANY.legalName }, areaServed: "IN" },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Services", item: `${COMPANY.url}/services` },
      { "@type": "ListItem", position: 2, name: s.divisionName, item: `${COMPANY.url}/services/${s.division}` },
      { "@type": "ListItem", position: 3, name: s.name }] },
    ...(s.faqs.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: s.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }] : []),
  ];

  return (
    <>
      <PageHero
        title={s.name}
        intro={s.summary}
        breadcrumb={<><Link href="/services" className="hover:text-charcoal">Services</Link> / <Link href={`/services/${s.division}`} className="hover:text-charcoal">{s.divisionName}</Link></>}
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" variant="ivory"><Link href="#enquire">Request a quote</Link></Button>
          <AskCoreButton dark question={`Tell me about ${s.name}`} />
        </div>
      </PageHero>

      <div className="container-x section-y grid gap-10 lg:gap-12 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-10">
          <dl className="grid grid-cols-2 gap-4 rounded-[6px] border border-sage/75 bg-bone p-5 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-muted">Division</dt>
              <dd className="mt-1 text-sm font-semibold text-olive">{s.divisionName}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-muted">Delivery</dt>
              <dd className="mt-1 text-sm font-semibold text-ink">{s.regulated ? "Coordinated with CA / CS" : "Direct NexCore team"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-muted">Workflow</dt>
              <dd className="num mt-1 text-sm font-semibold text-ink">{s.process.length} defined steps</dd>
            </div>
          </dl>
          {s.regulated && <Alert>This work must be signed or filed by an authorised professional, such as a Chartered Accountant, Company Secretary or advocate. NexCore prepares the file and coordinates the review; NexCore does not sign statutory attestations directly.</Alert>}
          <section aria-labelledby="docs-h">
            <h2 id="docs-h" className="text-2xl font-bold">{s.documentsAreDefault ? "What we'll need from you" : "Documents required"}</h2>
            <ul className="mt-4 space-y-2.5">{s.documents.map((d) => <li key={d} className="flex gap-3"><span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />{d}</li>)}</ul>
            {s.documentsAreDefault && <p className="mt-3 text-sm text-muted">We send a full checklist for your situation after the first call.</p>}
          </section>
          <section aria-labelledby="proc-h">
            <h2 id="proc-h" className="text-2xl font-bold">How it works</h2>
            <ol className="mt-5 space-y-4">{s.process.map((step, i) => (
              <li key={step} className="flex gap-4"><span className="num flex size-8 shrink-0 items-center justify-center rounded-full bg-olive text-sm font-semibold text-parchment">{i + 1}</span><span className="pt-1">{step}</span></li>))}</ol>
          </section>
          {s.faqs.length > 0 && (
            <section aria-labelledby="faq-h">
              <h2 id="faq-h" className="text-2xl font-bold">Questions</h2>
              <Accordion type="single" collapsible className="mt-3">
                {s.faqs.map((f, i) => <AccordionItem key={f.q} value={`f${i}`}><AccordionTrigger>{f.q}</AccordionTrigger><AccordionContent>{f.a}</AccordionContent></AccordionItem>)}
              </Accordion>
            </section>
          )}
          {related.length > 0 && (
            <section aria-labelledby="rel-h">
              <h2 id="rel-h" className="text-2xl font-bold">Related services</h2>
              <ul className="mt-4 flex flex-wrap gap-2">{related.map((r) => <li key={r.slug}><Link href={`/services/${s.division}/${r.slug}`} className="inline-block rounded-full border border-line px-4 py-2 text-sm hover:border-primary">{r.name}</Link></li>)}</ul>
            </section>
          )}
        </div>
        <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start">
          <Card className="p-6">
            <h2 className="text-lg font-bold">Pricing</h2>
            <p className="mt-2 text-sm text-muted">{s.pricingMode === "quote" ? "Priced after a short call. Your quote lists our professional fee, government fees and tax separately." : "Published pricing will appear here once set by our team."}</p>
            <p className="mt-4 text-xs text-muted">Online ordering and payment open with the client portal.</p>
          </Card>
          <Card id="enquire" className="scroll-mt-28 p-6">
            <h2 className="mb-5 text-lg font-bold">Ask about {s.name}</h2>
            <ContactForm narrow serviceSlug={s.slug} defaultMessage={`I'd like to know more about ${s.name}.`} />
          </Card>
        </aside>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(ld) }} />
    </>
  );
}
