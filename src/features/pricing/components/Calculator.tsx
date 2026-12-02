import type { PricedService } from "@/features/pricing/lib/types";
import { CATEGORIES } from "@/config/pricing/services";

/** Server shell; fields and the breakdown are filled in by pricing-ui.ts. */
export function Calculator({ services, initial = "private-limited-company" }: { services: PricedService[]; initial?: string }) {
  return (
    <section id="calculator" data-pricing-calculator aria-labelledby="calc-title" className="scroll-mt-28 border-y border-sage bg-sage-pale/45">
      <div className="container-x section-y grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h2 id="calc-title" className="text-3xl font-extrabold tracking-tight sm:text-4xl">Price calculator</h2>
          <p className="mt-2 text-muted">Pick a service and enter your details. The breakdown updates as you type and says which amounts are verified.</p>
          <label className="mt-6 block text-sm" htmlFor="calc-service"><span className="font-semibold text-ink">Service</span>
            <select id="calc-service" name="service" defaultValue={initial} className="mt-1 h-11 w-full rounded-[4px] border border-olive/50 bg-bone px-3 text-ink focus:border-olive focus:outline-none">
              {Object.entries(CATEGORIES).map(([k, c]) => (
                <optgroup key={k} label={c.name}>{services.filter((s) => s.category === k).map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</optgroup>
              ))}
            </select>
          </label>
          <p data-calc-category className="mt-1 text-xs text-muted" />
          <div data-calc-fields className="mt-5 space-y-4" />
        </div>
        <div data-calc-output aria-live="polite">
          <noscript><p className="text-muted">The calculator needs JavaScript. Every card above shows the same breakdown for typical details.</p></noscript>
        </div>
      </div>
    </section>
  );
}
