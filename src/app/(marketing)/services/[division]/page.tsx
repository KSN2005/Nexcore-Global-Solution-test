import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { listDivisions } from "@/server/repositories/service-repository";
import { DIVISIONS } from "@/config/catalogue";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHero } from "@/components/layout/PageHero";

export const revalidate = 300;
type P = { params: Promise<{ division: string }> };
export function generateStaticParams() { return DIVISIONS.map((d) => ({ division: d.slug })); }

async function get(slug: string) {
  const { divisions } = await listDivisions();
  return divisions.find((d) => d.slug === slug) ?? notFound();
}
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const d = await get((await params).division);
  return { title: d.name, description: d.summary, alternates: { canonical: `/services/${d.slug}` } };
}

export default async function DivisionPage({ params }: P) {
  const d = await get((await params).division);
  return (
    <>
      <PageHero
        title={d.name}
        intro={d.summary}
        breadcrumb={<><Link href="/services" className="hover:text-charcoal">Services</Link> / {d.short}</>}
      >
        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg" variant="ivory"><Link href="/contact">Book consultation</Link></Button>
        </div>
      </PageHero>
      <div className="container-x section-y">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {d.services.map((s) => (
            <li key={s.slug}>
              <Link href={`/services/${d.slug}/${s.slug}`} className="group block h-full">
                <Card className="h-full p-6 transition-colors group-hover:border-sage">
                  <h2 className="flex items-start justify-between gap-3 text-lg font-bold">{s.name}<ArrowUpRight className="mt-1 size-4 shrink-0 text-muted group-hover:text-primary" aria-hidden /></h2>
                  <p className="mt-2 text-sm text-muted">{s.summary}</p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
