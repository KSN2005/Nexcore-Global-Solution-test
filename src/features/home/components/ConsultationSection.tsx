import { Layers } from "lucide-react";
import { Section } from "./Section";
import { Card } from "@/components/ui/card";
import { ContactForm } from "@/features/contact/components/ContactForm";
import { COMPANY } from "@/config/site";

/* 8. Direct Consultation Section — Parchment (#EFE9DA) */
export function ConsultationSection() {
  return (
    <Section id="consultation" tone="parchment" labelledBy="consult-h" tight className="!border-b-0">
      <div className="grid gap-10 lg:gap-12 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Direct Enquiry</p>
          <h2 id="consult-h" className="mt-2.5 text-3xl font-semibold text-olive sm:text-[40px]">Book a consultation</h2>
          <span aria-hidden className="mt-3 block h-[2px] w-12 bg-brass" />
          <p className="mt-4 text-base leading-[1.6] text-ink sm:text-[17px]">
            Share what your business needs and when suits you best. Our Faridabad and New Delhi team responds within one working day.
          </p>
          <div className="mt-8 space-y-4 border-t border-sage/70 pt-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Direct Telephone</p>
              <div className="mt-1.5 space-y-1">
                {COMPANY.phones.map((p) => (
                  <a key={p} href={`tel:${p.replace(/\s/g, "")}`} className="num block text-lg font-semibold text-olive hover:text-moss">
                    {p}
                  </a>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Email</p>
              <a href={`mailto:${COMPANY.email}`} className="mt-1 inline-block text-sm font-medium text-olive underline underline-offset-4 hover:text-moss">
                {COMPANY.email}
              </a>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted">
              <Layers className="size-4 text-olive" aria-hidden />
              <span>Quotes always separate professional fees, government fees and tax.</span>
            </div>
          </div>
        </div>
        <Card className="p-6 sm:p-8">
          <ContactForm />
        </Card>
      </div>
    </Section>
  );
}
