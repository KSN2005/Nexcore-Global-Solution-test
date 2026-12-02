import Link from "next/link";
import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { notFound } from "next/navigation";
import { COUNTRY_PAGES, DIVISIONS } from "@/config/catalogue";
import { Alert } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type P = { params: Promise<{ country: string }> };
export function generateStaticParams() { return COUNTRY_PAGES.map((c) => ({ country: c.slug })); }
const get = (slug: string) => COUNTRY_PAGES.find((c) => c.slug === slug) ?? notFound();
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = get((await params).country);
  return { title: `NexCore in ${c.name}`, description: c.body, alternates: { canonical: `/solutions/${c.slug}` } };
}

export default async function CountryPage({ params }: P) {
  const c = get((await params).country);
  const intl = DIVISIONS.find((d) => d.slug === "international-accounting")!;
  return (
    <>
    <PageHero title={c.name} intro={c.body} breadcrumb={<><Link href="/solutions" className="hover:text-charcoal">Country solutions</Link> / {c.name}</>}>
      <p className="mt-5 inline-flex items-center gap-2 text-sm"><span className={c.status === "available" ? "data-dot" : "data-dot data-dot-warn"} aria-hidden />{c.status === "available" ? "Available" : "Not confirmed"}</p>
    </PageHero>
    <div className="container-x section-y">
      {c.status !== "available" && <Alert className="max-w-2xl">We haven&apos;t confirmed that we can serve clients in {c.name}. We won&apos;t take on work that needs a local licence we don&apos;t hold.</Alert>}
      {c.slug !== "india" && (
        <section className="mt-12">
          <h2 className="text-2xl font-bold">International accounting services</h2>
          <ul className="mt-4 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {intl.services.slice(0, 10).map((s) => <li key={s.name} className="border-b border-line py-3">{s.name}</li>)}
          </ul>
        </section>
      )}
      <div className="mt-10 flex flex-wrap gap-3">
        <Button asChild><Link href={`/contact?topic=International%20accounting&message=${encodeURIComponent(`Country: ${c.name}. `)}`}>Talk to us about {c.name}</Link></Button>
        <Button asChild variant="secondary"><Link href={c.slug === "india" ? "/services" : "/services/international-accounting"}>See services</Link></Button>
      </div>
    </div>
    </>
  );
}
