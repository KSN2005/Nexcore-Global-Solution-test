import Link from "next/link";
import { Section } from "./Section";
import { Button } from "@/components/ui/button";

/* 7. Final Call to Action (Deep Moss #22301F) */
export function FinalCtaSection() {
  return (
    <Section tone="moss" labelledBy="cta-h" tight>
      <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brass">
            Global Delivery from India
          </p>
          <h2 id="cta-h" className="mt-2.5 text-3xl font-semibold leading-[1.15] text-bone sm:text-[40px]">
            Ready for finance and brand work you can verify line by line?
          </h2>
          <p className="mt-3 text-base leading-[1.6] text-sage-pale sm:text-[17px]">
            Begin with a single statutory filing, recurring offshore bookkeeping or a full company and website launch.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3.5">
          <Button asChild size="lg" variant="ivory">
            <Link href="/contact">Get Started</Link>
          </Button>
          <Button asChild size="lg" variant="outlineLight">
            <Link href="#consultation">Book a Consultation</Link>
          </Button>
        </div>
      </div>
    </Section>
  );
}
