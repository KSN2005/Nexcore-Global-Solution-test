import type { Metadata } from "next";
import Link from "next/link";
import Directory from "@/features/calc/components/Directory";
import { Button } from "@/components/ui/button";
import { CALCULATORS, toMeta } from "@/features/calc/lib/calculators";

export const metadata: Metadata = {
  title: "Finance, tax and payroll calculators",
  description: "Free GST, Income Tax (ITR Estimate), TDS, Fixed Deposit, Depreciation, GST Late Fee, Break-even and CTC to In-Hand calculators with full breakdowns.",
  alternates: { canonical: "/calculators" },
};

export default function CalculatorsPage() {
  return (
    <div className="calc-hub">
      <section className="page-hero surface-grid surface-grid-fade border-b border-dline">
        <div className="container-x section-hero-y">
          <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.12] tracking-tight sm:text-5xl">Finance, tax and payroll calculators</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-sage-pale">{CALCULATORS.length} free tools for GST, income tax, TDS, fixed deposits, depreciation, late fees, break-even planning and salary take-home. No login or lead form required.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link href="/transparent-pricing#calculator">Price a NexCore service</Link></Button>
            <Button asChild variant="outlineLight" size="lg"><Link href="/contact">Talk to an expert</Link></Button>
          </div>
        </div>
      </section>
      <div className="container-x section-y-tight">
        <div data-calc-directory><Directory items={CALCULATORS.map(toMeta)} /></div>
      </div>
    </div>
  );
}
