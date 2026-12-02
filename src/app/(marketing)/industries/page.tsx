import Link from "next/link";
import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { INDUSTRIES } from "@/config/content";
import { allServices } from "@/config/catalogue";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Industries", description: "NexCore services grouped by industry.", alternates: { canonical: "/industries" } };
const NAMES = Object.fromEntries(allServices().map((s) => [s.slug, s.name]));

export default function IndustriesPage() {
  return (
    <>
    <PageHero title="Industries" intro="See where businesses in your sector typically begin before choosing individual services." />
    <div className="container-x section-y">
      <div className="divide-y divide-line border-y border-line">
        {INDUSTRIES.map((i) => (
          <section key={i.slug} id={i.slug} className="grid scroll-mt-28 gap-4 py-8 md:grid-cols-[1fr_1.6fr]">
            <div><h2 className="text-2xl font-bold">{i.name}</h2><p className="mt-2 text-muted">{i.need}</p></div>
            <div className="flex flex-wrap content-start items-center gap-2">
              {i.services.map(([d, s]) => <Link key={s} href={`/services/${d}/${s}`} className="rounded-full border border-line px-4 py-2 text-sm hover:border-primary">{NAMES[s]}</Link>)}
              <Button asChild variant="link" className="ml-2 whitespace-normal text-left"><Link href={`/contact?topic=Something%20else&message=${encodeURIComponent(`Industry: ${i.name}. `)}`}>Ask about {i.name.toLowerCase()}</Link></Button>
            </div>
          </section>
        ))}
      </div>
    </div>
    </>
  );
}
