import Link from "next/link";
import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { COUNTRY_PAGES } from "@/config/catalogue";
import { Badge } from "@/components/ui/card";

export const metadata: Metadata = { title: "Country solutions", description: "What NexCore offers in India, for US firms and in other countries.", alternates: { canonical: "/solutions" } };

export default function SolutionsPage() {
  return (
    <>
    <PageHero title="Country solutions" intro={<>See directly where NexCore can serve you today and which regions still await local authorisation.</>} />
    <div className="container-x section-y">
      <ul className="divide-y divide-line border-y border-line">
        {COUNTRY_PAGES.map((c) => (
          <li key={c.slug}>
            <Link href={`/solutions/${c.slug}`} className="group grid gap-3 py-7 md:grid-cols-[1fr_2fr] md:gap-8">
              <div><h2 className="text-2xl font-bold group-hover:text-primary-text">{c.name}</h2>
                <Badge tone={c.status === "available" ? "success" : "warning"} className="mt-2">{c.status === "available" ? "Available" : "Not confirmed"}</Badge></div>
              <p className="text-muted">{c.body}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
    </>
  );
}
