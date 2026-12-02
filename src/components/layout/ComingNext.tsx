import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHero } from "./PageHero";
/** Honest page for features scheduled for a later phase: says what's coming and offers the working route today. */
export function ComingNext({ title, intro, items, phase }: { title: string; intro: string; items: string[]; phase: string }) {
  return (
    <>
    <PageHero title={title} intro={intro}>
      <p className="mt-5 inline-flex items-center gap-2 text-sm"><span className="data-dot data-dot-warn" aria-hidden />{phase}</p>
    </PageHero>
    <div className="container-x section-y">
      <ul className="grid max-w-3xl gap-x-10 sm:grid-cols-2">{items.map((i) => <li key={i} className="border-b border-line py-3">{i}</li>)}</ul>
      <div className="mt-10 flex flex-wrap gap-3"><Button asChild><Link href="/contact">Talk to our team</Link></Button><Button asChild variant="secondary"><Link href="/services">Browse services</Link></Button></div>
    </div>
    </>
  );
}
