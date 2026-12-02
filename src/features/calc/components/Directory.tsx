'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { CATEGORIES, type CalcMeta, type Category } from '@/features/calc/lib/types';

const ICON: Record<Category, string> = { finance: '₹', tax: '%', business: '▲', pricing: '◆' };

export default function Directory({ items }: { items: CalcMeta[] }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Category | 'all'>('all');
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items.filter((c) => (cat === 'all' || c.category === cat) && (!t || [c.title, c.short, ...c.keywords].some((x) => x.toLowerCase().includes(t))));
  }, [q, cat, items]);

  return (
    <div>
      <div className="card flex flex-col gap-4 p-4 sm:p-5">
        <div className="relative">
          <svg className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="search" className="input pl-11" placeholder="Search calculators — GST, Income Tax, TDS, FD, CTC…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search calculators" />
        </div>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Categories">
          {[{ id: 'all' as const, label: 'All' }, ...CATEGORIES].map((c) => {
            const count = c.id === 'all' ? items.length : items.filter((i) => i.category === c.id).length;
            return (
              <button key={c.id} role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)}
                className={`chip shrink-0 ${cat === c.id ? 'border-olive bg-olive text-parchment' : 'border-sage bg-bone text-ink hover:border-olive hover:bg-sage-pale'}`}>
                {c.label} <span className="ml-1 opacity-75">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {CATEGORIES.filter((c) => cat === 'all' || c.id === cat).map((c) => {
        const group = list.filter((i) => i.category === c.id);
        if (!group.length) return null;
        return (
          <section key={c.id} className="mt-10">
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <h2 className="text-xl font-bold tracking-tight text-olive">{c.label}</h2>
              <span className="text-sm text-muted">{c.blurb}</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.map((i) => (
                <Link key={i.slug} href={`/calculators/${i.slug}`} className="card group flex flex-col p-5 transition-colors hover:border-olive hover:bg-sage-pale">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="grid h-10 w-10 place-items-center rounded-[4px] bg-sage-pale text-lg font-bold text-olive">{ICON[i.category]}</span>
                    {i.estimate && <span className="rounded-[4px] border border-sage bg-parchment px-2 py-0.5 text-[11px] font-semibold text-ink">Estimate</span>}
                  </div>
                  <h3 className="font-semibold text-ink group-hover:text-olive">{i.title}</h3>
                  <p className="mt-1 flex-1 text-sm leading-relaxed text-muted">{i.short}</p>
                  <span className="mt-4 text-sm font-semibold text-olive">Calculate →</span>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
      {!list.length && <p className="mt-12 text-center text-muted">No calculators match “{q}”.</p>}
    </div>
  );
}
