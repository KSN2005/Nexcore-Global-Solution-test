import type { EngineData } from "@/features/pricing/lib/engine";
import type { PricedService } from "@/features/pricing/lib/types";
import { CATEGORIES } from "@/config/pricing/services";
import { PORTALS } from "@/config/pricing/sources";
import { PricingCard } from "./PricingCard";

const select = "h-11 w-full rounded-[4px] border border-olive/50 bg-bone px-3 text-sm text-ink focus:border-olive focus:outline-none";
const pill = "shrink-0 rounded-[4px] border border-sage bg-bone px-4 py-2 text-sm font-semibold text-olive hover:border-olive hover:bg-sage-pale aria-pressed:border-olive aria-pressed:bg-olive aria-pressed:text-parchment";

export function Directory({ services, data }: { services: PricedService[]; data: EngineData }) {
  const depts = PORTALS.filter((p) => services.some((s) => s.portalKey === p.key));
  return (
    <section data-pricing-directory aria-labelledby="directory-title" className="container-x section-y">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="directory-title" className="text-3xl font-extrabold tracking-tight sm:text-4xl">Find your service</h2>
          <p className="mt-2 max-w-2xl text-muted">Every Indian service with its government fee, our fee and GST shown separately. Prices on the cards use typical details; change them in the calculator.</p>
        </div>
        <p className="text-sm font-semibold text-muted" data-count aria-live="polite">{services.length} services</p>
      </div>

      <div className="mt-6 space-y-4" role="search">
        <label className="relative block"><span className="sr-only">Search services</span>
          <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input data-filter="q" type="search" placeholder="Search services, e.g. GST, trademark" className="h-14 w-full rounded-[6px] border border-olive/50 bg-bone pl-12 pr-4 text-base text-ink placeholder:text-muted focus:border-olive focus:outline-none" />
        </label>
        <input type="hidden" data-filter="category" value="" />
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Category">
          <button type="button" data-cat="" aria-pressed="true" className={pill}>All</button>
          {Object.entries(CATEGORIES).map(([k, c]) => <button key={k} type="button" data-cat={k} aria-pressed="false" className={pill}>{c.short}</button>)}
        </div>
        <details className="rounded-[6px] border border-sage bg-bone">
          <summary className="flex cursor-pointer select-none items-center justify-between px-4 py-3 text-sm font-semibold">More filters<span className="hidden text-xs font-normal text-muted sm:inline">Department, state, billing, fee type, applicant</span></summary>
          <div className="grid gap-3 border-t border-line p-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-sm"><span className="mb-1 block font-semibold">Government department</span>
              <select data-filter="dept" className={select}><option value="">All departments</option>
                {depts.map((p) => <option key={p.key} value={p.key}>{p.authority}</option>)}</select></label>
            <label className="text-sm"><span className="mb-1 block font-semibold">State</span>
              <select data-filter="state" className={select}><option value="">Any</option><option value="all">Same across India</option><option value="state">Varies by state</option></select></label>
            <label className="text-sm"><span className="mb-1 block font-semibold">Billing</span>
              <select data-filter="billing" className={select}><option value="">One-time and recurring</option><option value="one-time">One-time</option><option value="recurring">Recurring</option></select></label>
            <label className="text-sm"><span className="mb-1 block font-semibold">Government fee</span>
              <select data-filter="fee" className={select}><option value="">Any</option><option value="fixed">Fixed</option><option value="variable">Variable</option><option value="none">No government fee</option></select></label>
            <label className="text-sm"><span className="mb-1 block font-semibold">For</span>
              <select data-filter="applicant" className={select}><option value="">Everyone</option><option value="individual">Individuals</option><option value="business">Businesses</option><option value="ngo">NGOs</option></select></label>
            <div className="sm:col-span-2 lg:col-span-5"><button type="button" data-reset className="text-sm font-semibold text-primary-text underline underline-offset-4">Clear all filters</button></div>
          </div>
        </details>
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {services.map((s) => <PricingCard key={s.slug} service={s} data={data} />)}
      </div>
      <p data-empty hidden className="mt-6 rounded-[6px] border border-sage bg-bone p-6 text-muted">No service matches those filters. Clear a filter, or ask CORE what you need.</p>
      <div className="mt-6 text-center"><button type="button" data-more hidden className="h-11 rounded-[4px] border border-sage px-5 font-semibold text-olive hover:border-olive hover:bg-sage-pale">Show all services</button></div>
    </section>
  );
}
