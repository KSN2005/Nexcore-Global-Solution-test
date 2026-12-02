'use client';
import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import { getCalc } from '@/features/calc/lib/calculators';
import { fmt } from '@/features/calc/lib/format';
import type { CalcDef, CalcResult, Field, Values } from '@/features/calc/lib/types';
import ActionBar from './ActionBar';

const Chart = dynamic(() => import('./Charts'), { ssr: false, loading: () => <div className="card h-56 animate-pulse" /> });

type Raw = Record<string, string | boolean>;
const defaults = (fs: Field[]): Raw => Object.fromEntries(fs.map((f) => [f.key, typeof f.default === 'boolean' ? f.default : String(f.default)]));

function validate(f: Field, raw: string | boolean): string | null {
  if (f.type !== 'number') return null;
  const t = String(raw).trim();
  if (t === '') return f.optional ? null : 'Required';
  const x = Number(t);
  if (!Number.isFinite(x)) return 'Enter a valid number';
  if (x < 0 && !f.allowNegative) return 'Cannot be negative';
  if (f.min !== undefined && x < f.min) return `Minimum ${f.min.toLocaleString('en-IN')}`;
  if (f.max !== undefined && x > f.max) return `Maximum ${f.max.toLocaleString('en-IN')}`;
  return null;
}

export function resultText(title: string, r: CalcResult) {
  const lines = [...r.primary, ...(r.breakdown ?? [])].map((l) => `${l.label}: ${fmt(l.value, l.fmt)}`);
  return [`${title} (estimate)`, ...lines].join('\n');
}

function FieldInput({ f, value, error, onChange }: { f: Field; value: string | boolean; error: string | null; onChange: (v: string | boolean) => void }) {
  const id = `f-${f.key}`;
  if (f.type === 'toggle')
    return (
      <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-4 rounded-[6px] border border-olive/45 bg-parchment/60 px-3 py-2.5">
        <span className="text-sm font-medium text-ink">{f.label}</span>
        <input id={id} type="checkbox" className="peer sr-only" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
        <span className="relative h-6 w-11 shrink-0 rounded-full border border-sage bg-sage-pale transition after:absolute after:left-0.5 after:top-0.5 after:h-4.5 after:w-4.5 after:rounded-full after:bg-bone after:transition peer-checked:border-olive peer-checked:bg-olive peer-focus-visible:ring-3 peer-focus-visible:ring-sage-pale peer-checked:after:translate-x-5" />
      </label>
    );
  return (
    <div>
      <label htmlFor={id} className="label">{f.label}</label>
      {f.type === 'select' ? (
        <select id={id} className="input" value={String(value)} onChange={(e) => onChange(e.target.value)}>
          {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : (
        <>
          <div className="relative">
            {f.prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">{f.prefix}</span>}
            <input id={id} inputMode="decimal" className={`input tabular-nums ${f.prefix ? 'pl-7' : ''} ${f.unit ? 'pr-16' : ''} ${error ? 'input-err' : ''}`}
              value={String(value)} onChange={(e) => onChange(e.target.value.replace(/[^0-9.\-]/g, ''))} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined} />
            {f.unit && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">{f.unit}</span>}
          </div>
          {f.slider && <input type="range" aria-label={`${f.label} slider`} className="mt-2 w-full" min={f.slider[0]} max={f.slider[1]} step={f.step ?? (f.slider[1] - f.slider[0] > 1000 ? 1000 : 1)} value={Number(value) || 0} onChange={(e) => onChange(e.target.value)} />}
        </>
      )}
      {error ? <p id={`${id}-e`} className="mt-1 text-xs font-medium text-error">{error}</p> : f.help ? <p className="mt-1 text-xs text-muted">{f.help}</p> : null}
    </div>
  );
}

function Generic({ def }: { def: CalcDef }) {
  const fields = useMemo(() => def.fields ?? [], [def.fields]);
  const [raw, setRaw] = useState<Raw>(() => defaults(fields));
  const [showAll, setShowAll] = useState(false);
  const values: Values = useMemo(() => Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === 'boolean' ? v : fields.find((f) => f.key === k)?.type === 'number' ? Number(v) : v])), [raw, fields]);
  const visible = fields.filter((f) => !f.showIf || f.showIf(values));
  const errors = Object.fromEntries(visible.map((f) => [f.key, validate(f, raw[f.key])]));
  const valid = Object.values(errors).every((e) => !e);
  const result = useMemo<CalcResult | null>(() => {
    if (!valid || !def.compute) return null;
    try { return def.compute(values); } catch { return null; }
  }, [valid, values, def]);

  const set = (f: Field, v: string | boolean) => {
    setRaw((r) => {
      const next = { ...r, [f.key]: v };
      if (f.applies && typeof v === 'string') Object.entries(f.applies(v)).forEach(([k, x]) => (next[k] = typeof x === 'boolean' ? x : String(x)));
      return next;
    });
  };

  const rows = result?.table?.rows ?? [];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <form className="card h-fit space-y-4 p-5 lg:sticky lg:top-20" onSubmit={(e) => e.preventDefault()} noValidate>
        {visible.map((f) => <FieldInput key={f.key} f={f} value={raw[f.key]} error={errors[f.key]} onChange={(v) => set(f, v)} />)}
      </form>

      <section className="space-y-5" aria-live="polite">
        {!result ? (
          <div className="card flex flex-wrap items-center justify-between gap-3 p-6 text-sm text-muted">
            Fix the highlighted inputs to see results.
            <button type="button" className="btn-ghost" onClick={() => setRaw(defaults(fields))}>Reset</button>
          </div>
        ) : (
          <>
            <div className="overflow-hidden rounded-[6px] border border-olive bg-moss p-5 text-parchment sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-widest text-sage-pale">Result</span>
                {def.estimate && <span className="rounded-[4px] border border-sage/60 bg-olive px-2.5 py-0.5 text-xs font-semibold text-parchment">Estimate</span>}
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {result.primary.map((l, i) => (
                  <div key={l.label} className={i === 0 ? 'sm:col-span-3' : ''}>
                    <div className="text-sm text-sage-pale">{l.label}</div>
                    <div className={`font-bold tabular-nums tracking-tight ${i === 0 ? 'text-3xl sm:text-4xl' : 'text-xl'} ${l.strong && i ? 'text-sage-pale' : 'text-parchment'}`}>{fmt(l.value, l.fmt)}</div>
                  </div>
                ))}
              </div>
            </div>
            {result.warning && <div role="alert" className="rounded-[6px] border border-brass bg-parchment px-4 py-3 text-sm text-ink">{result.warning}</div>}
            <ActionBar title={def.title} getText={() => resultText(def.title, result)} onReset={() => setRaw(defaults(fields))} />
            {result.chart && <Chart spec={result.chart} />}
            {result.breakdown && (
              <div className="card p-5">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Calculation breakdown</h3>
                <dl className="divide-y divide-sage/50 text-sm">
                  {result.breakdown.map((l, i) => (
                    <div key={`${l.label}${i}`} className={`flex justify-between gap-4 py-2 ${l.strong ? 'font-semibold text-ink' : ''}`}>
                      <dt className="text-muted">{l.label}</dt><dd className="text-right tabular-nums text-ink">{fmt(l.value, l.fmt)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {result.table && (
              <div className="card overflow-hidden">
                <h3 className="px-5 pt-5 text-sm font-semibold uppercase tracking-wide text-muted">{result.table.title}</h3>
                <div className="overflow-x-auto p-5 pt-3">
                  <table className="w-full min-w-[420px] text-sm">
                    <thead><tr className="border-b border-sage text-left text-muted">{result.table.columns.map((c, i) => <th key={c} className={`py-2 font-medium ${i ? 'text-right' : ''}`}>{c}</th>)}</tr></thead>
                    <tbody>
                      {(showAll ? rows : rows.slice(0, 10)).map((r, ri) => (
                        <tr key={ri} className="border-b border-sage/45 last:border-0">
                          {r.map((c, ci) => <td key={ci} className={`py-2 tabular-nums text-ink ${ci ? 'text-right' : ''}`}>{fmt(c, result.table?.fmts?.[ci] ?? 'num')}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {rows.length > 10 && <button type="button" className="mt-3 text-sm font-semibold text-olive underline underline-offset-4 hover:text-moss" onClick={() => setShowAll((x) => !x)}>{showAll ? 'Show less' : `Show all ${rows.length} rows`}</button>}
                </div>
              </div>
            )}
            {!!result.notes?.length && <ul className="list-disc space-y-1 pl-5 text-xs text-muted">{result.notes.map((t) => <li key={t}>{t}</li>)}</ul>}
          </>
        )}
      </section>
    </div>
  );
}

export default function CalculatorRunner({ slug }: { slug: string }) {
  const def = getCalc(slug);
  if (!def) return null;
  return <Generic def={def} />;
}
