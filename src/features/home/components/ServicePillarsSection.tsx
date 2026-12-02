import Link from "next/link";
import { ArrowUpRight, FileCheck2, Landmark, Palette } from "lucide-react";
import { Section, SectionHeading } from "./Section";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { DIVISIONS } from "@/config/catalogue";
import type { DivisionView } from "@/server/repositories/service-repository";

/* 2. Two Service Pillars + Ruled Catalogue Index — Bone (#F8F5EC) */
const SHORT = Object.fromEntries(DIVISIONS.map((d) => [d.slug, d.short]));

export function ServicePillarsSection({
  divisions,
  popular,
}: {
  divisions: DivisionView[];
  popular: { slug: string; name: string; division: string; divisionName: string }[];
}) {
  const total = divisions.reduce((n, d) => n + d.services.length, 0);
  return (
    <Section tone="bone" labelledBy="pillars-h">
      <SectionHeading
        id="pillars-h"
        eyebrow="Practice Areas"
        title="Two core pillars, one accountable firm"
        intro="Start with core finance and accounting compliance, then add web engineering or branding from the same accountable team."
      >
        <Button asChild variant="secondary">
          <Link href="/services">Explore all {total} services</Link>
        </Button>
      </SectionHeading>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Main Pillar: Finance and Accounting */}
        <div className="flex flex-col rounded-[6px] border border-sage border-t-2 border-t-olive bg-parchment p-7 sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex size-10 items-center justify-center rounded-[4px] bg-olive text-bone">
              <Landmark className="size-5" aria-hidden />
            </span>
            <Badge tone="brass">Main Pillar · CA Reviewed</Badge>
          </div>
          <h3 className="mt-5 text-2xl font-semibold text-olive sm:text-3xl">Finance &amp; Accounting</h3>
          <p className="mt-3 text-base leading-[1.6] text-ink">
            Monthly bookkeeping, Indian statutory compliance, company formation and offshore accounting delivered for US CPA firms and domestic founders.
          </p>
          <ul className="mt-6 grid gap-x-6 gap-y-3 border-t border-sage/60 pt-5 text-[15px] text-ink sm:grid-cols-2">
            {[
              "Monthly bookkeeping & reconciliations",
              "GST registration & GSTR-1 / 3B filings",
              "TDS returns & income tax filings",
              "Company, LLP & startup registrations",
              "ROC annual compliance & filings",
              "US & global books (QuickBooks, Xero)",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <FileCheck2 className="mt-1 size-4 shrink-0 text-olive" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3 pt-2">
            <Button asChild>
              <Link href="/services/finance-accounting-compliance">India Finance &amp; Compliance</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/services/international-accounting">International Bookkeeping</Link>
            </Button>
          </div>
        </div>

        {/* Supporting Pillar: Branding and Web */}
        <div className="flex flex-col rounded-[6px] border border-sage bg-parchment/60 p-7 sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex size-10 items-center justify-center rounded-[4px] bg-sage-pale text-olive">
              <Palette className="size-5" aria-hidden />
            </span>
            <Badge tone="olive">Supporting Pillar</Badge>
          </div>
          <h3 className="mt-5 text-2xl font-semibold text-olive sm:text-3xl">Branding &amp; Web</h3>
          <p className="mt-3 text-base leading-[1.6] text-ink">
            Brand identity, corporate websites and custom business software executed with milestone approvals alongside your finance setup.
          </p>
          <ul className="mt-6 space-y-3 border-t border-sage/60 pt-5 text-[15px] text-ink">
            {[
              "Logo design & brand guidelines",
              "Corporate & e-commerce websites",
              "Custom portals, CRM & billing software",
              "Print collateral, packaging & AI automation",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <FileCheck2 className="mt-1 size-4 shrink-0 text-olive" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-auto flex flex-wrap gap-3 pt-8">
            <Button asChild variant="secondary">
              <Link href="/services/branding-printing">Branding &amp; Design</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/services/technology-software">Web &amp; Software →</Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Ruled 6-Division Directory */}
      <div className="mt-12 border-t border-sage/70 pt-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">All {divisions.length} Service Divisions</p>
        <div className="mt-4 grid divide-y divide-sage/60 border-y border-sage/60 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
          {divisions.map((d) => (
            <Link
              key={d.slug}
              href={`/services/${d.slug}`}
              className="group flex items-center justify-between gap-4 border-b border-sage/40 px-2 py-4 transition-colors duration-200 hover:bg-sage-pale/55 sm:px-4"
            >
              <div className="min-w-0">
                <p className="font-sans text-[15px] font-semibold text-ink group-hover:text-olive">{d.name}</p>
                <p className="num mt-0.5 text-xs text-muted">{d.services.length} services</p>
              </div>
              <ArrowUpRight className="size-4 shrink-0 text-muted group-hover:text-olive" aria-hidden />
            </Link>
          ))}
        </div>
      </div>

      {/* Most Requested Services */}
      <div className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h3 className="text-2xl font-semibold text-olive">Most requested services</h3>
          <Link href="/services" className="text-sm font-semibold text-olive underline underline-offset-4 hover:text-moss">
            Filter &amp; search catalogue
          </Link>
        </div>
        <ul className="mt-5 grid gap-x-10 border-t border-sage/60 sm:grid-cols-2 lg:grid-cols-3">
          {popular.map((s) => (
            <li key={s.slug} className="border-b border-sage/50">
              <Link href={`/services/${s.division}/${s.slug}`} className="group flex items-baseline justify-between gap-4 py-3.5 transition-colors duration-200 hover:text-olive">
                <span className="font-medium text-ink group-hover:text-olive">{s.name}</span>
                <span className="text-right text-xs text-muted">{SHORT[s.division] ?? s.divisionName}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
