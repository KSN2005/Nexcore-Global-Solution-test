import Link from "next/link";
import type { Metadata } from "next";
import { listDivisions } from "@/server/repositories/service-repository";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/layout/PageHero";
import { DevSourceNote } from "@/components/layout/DevSourceNote";

export const metadata: Metadata = { title: "Services", description: "Accounting, GST, income tax, company registration, international bookkeeping, websites, software, branding and AI services.", alternates: { canonical: "/services" } };
export const revalidate = 300;

export default async function ServicesPage() {
  const { divisions, source } = await listDivisions();
  return (
    <>
      <DevSourceNote source={source} />
      <PageHero
        title="Services"
        intro="Choose one of our six divisions below to review service scope, required documents, and filing steps."
      />
      <div className="container-x section-y space-y-12">
        {divisions.map((d) => (
          <section key={d.slug} aria-labelledby={`d-${d.slug}`}>
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
              <div><h2 id={`d-${d.slug}`} className="text-2xl font-bold"><Link href={`/services/${d.slug}`} className="hover:text-primary-text">{d.name}</Link></h2>
                <p className="mt-1 max-w-2xl text-muted">{d.summary}</p></div>
              <span className="num text-sm text-muted">{d.services.length} services</span>
            </div>
            <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
              {d.services.map((s) => (
                <li key={s.slug} className="border-b border-line">
                  <Link href={`/services/${d.slug}/${s.slug}`} className="block py-3.5 font-medium hover:text-primary-text">{s.name}</Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <Card className="flex flex-wrap items-center justify-between gap-4 bg-ivory p-6">
          <p className="font-medium">Not sure which service applies to your business?</p>
          <Button asChild variant="secondary"><Link href="/contact">Ask our team</Link></Button>
        </Card>
      </div>
    </>
  );
}
