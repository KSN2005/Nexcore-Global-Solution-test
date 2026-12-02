import { Section, SectionHeading } from "./Section";
import { Badge } from "@/components/ui/card";

/* 6. Testimonials Placeholder — Bone (#F8F5EC) */
const TESTIMONIAL_SLOTS = [
  {
    segment: "US CPA Partner",
    quote: "Placeholder for verified client quote on offshore month-end close, QuickBooks reconciliations and turnaround discipline.",
    attribution: "Client review placeholder · US accounting engagement",
  },
  {
    segment: "Indian MSME Founder",
    quote: "Placeholder for verified client quote on GST registration, GSTR-3B reconciliation and monthly compliance clarity.",
    attribution: "Client review placeholder · India compliance engagement",
  },
  {
    segment: "Startup & Brand Launch",
    quote: "Placeholder for verified client quote on company incorporation combined with brand identity and corporate website delivery.",
    attribution: "Client review placeholder · Registration & web engagement",
  },
] as const;

export function TestimonialsSection() {
  return (
    <Section tone="bone" labelledBy="testimonials-h">
      <SectionHeading
        id="testimonials-h"
        eyebrow="Client Perspectives"
        title="Verified client reviews"
        intro="Verified testimonials will be published here as client sign-offs are completed."
      >
        <Badge tone="brass">Placeholder Layout</Badge>
      </SectionHeading>
      <div className="mt-10 grid divide-y divide-sage/70 border-y border-sage/70 md:grid-cols-3 md:divide-x md:divide-y-0">
        {TESTIMONIAL_SLOTS.map((t) => (
          <div key={t.segment} className="flex flex-col justify-between py-6 md:px-7 md:first:pl-0 md:last:pr-0">
            <div>
              <span className="font-display text-3xl leading-none text-brass" aria-hidden>“</span>
              <p className="mt-2 text-base leading-[1.6] text-ink">{t.quote}</p>
            </div>
            <div className="mt-6 border-t border-sage/50 pt-3">
              <p className="text-sm font-semibold text-olive">{t.segment}</p>
              <p className="mt-0.5 text-xs text-muted">{t.attribution}</p>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
