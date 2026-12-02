import Link from "next/link";
import { ArrowRight, Calculator } from "lucide-react";
import { Section, SectionHeading } from "./Section";
import { Button } from "@/components/ui/button";
import { CALCULATORS } from "@/features/calc/lib/calculators";

/* 4. Calculators Preview — Parchment (#EFE9DA) */
const FEATURED_SLUGS = [
  "gst-calculator",
  "income-tax-calculator",
  "tds-calculator",
  "fd-rd-calculator",
  "depreciation-calculator",
  "gst-late-fee-interest-calculator",
  "break-even-calculator",
  "salary-ctc-to-in-hand-calculator",
] as const;

export function CalculatorsSection() {
  const featured = FEATURED_SLUGS
    .map((slug) => CALCULATORS.find((c) => c.slug === slug))
    .filter((c): c is NonNullable<typeof c> => !!c);

  return (
    <Section tone="parchment" labelledBy="calc-h">
      <SectionHeading
        id="calc-h"
        eyebrow="Quantitative Tools"
        title="Financial calculators"
        intro={`${CALCULATORS.length} transparent calculators for GST, income tax, TDS, fixed deposits, depreciation, late fees, break-even and CTC to in-hand salary.`}
      >
        <Button asChild variant="secondary">
          <Link href="/calculators">Open calculators hub</Link>
        </Button>
      </SectionHeading>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {featured.map((c, idx) => (
          <Link
            key={c.slug}
            href={`/calculators/${c.slug}`}
            className="group flex flex-col rounded-[6px] border border-sage/80 bg-bone p-5 transition-colors duration-200 hover:border-olive hover:bg-sage-pale"
          >
            <div className="flex items-center justify-between">
              <span className="num text-xs font-semibold text-olive">0{idx + 1}</span>
              <Calculator className="size-4 text-olive" aria-hidden />
            </div>
            <p className="mt-4 font-display text-lg font-semibold text-olive">{c.title}</p>
            <p className="mt-1.5 line-clamp-2 text-sm leading-[1.6] text-muted">{c.short}</p>
            <p className="num mt-auto pt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-olive group-hover:text-moss">
              Calculate <ArrowRight className="size-3.5" aria-hidden />
            </p>
          </Link>
        ))}
      </div>
    </Section>
  );
}
