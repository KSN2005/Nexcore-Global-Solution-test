'use client';
import type { ChartSpec } from '@/features/calc/lib/types';
import { fmt } from '@/features/calc/lib/format';

const COLORS = ['#3C4A2A', '#A3AB84', '#22301F', '#B58B3A', '#3E7A4B', '#666C58'];

function Legend({ spec, total }: { spec: ChartSpec; total?: number }) {
  return (
    <ul className="space-y-2 text-sm">
      {spec.data.map((d, i) => (
        <li key={d.label} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-muted"><span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: COLORS[i % COLORS.length] }} />{d.label}</span>
          <span className="font-semibold tabular-nums text-ink">{fmt(d.value, spec.fmt)}{total ? <span className="ml-1.5 font-normal text-muted">{Math.round((d.value / total) * 100)}%</span> : null}</span>
        </li>
      ))}
    </ul>
  );
}

function Donut({ spec }: { spec: ChartSpec }) {
  const data = spec.data.filter((d) => d.value > 0);
  const total = data.reduce((a, d) => a + d.value, 0);
  if (!total) return null;
  const R = 15.9155;
  const offsets = data.reduce<number[]>((acc, _d, i) => { acc.push(i ? acc[i - 1] + (data[i - 1].value / total) * 100 : 0); return acc; }, []);
  return (
    <div className="grid items-center gap-6 sm:grid-cols-[160px_1fr]">
      <svg viewBox="0 0 42 42" className="mx-auto h-40 w-40 -rotate-90" role="img" aria-label={spec.title ?? 'Chart'}>
        <circle cx="21" cy="21" r={R} fill="none" stroke="#DCE0C9" strokeWidth="6" />
        {data.map((d, i) => {
          const pct = (d.value / total) * 100;
          return <circle key={d.label} cx="21" cy="21" r={R} fill="none" stroke={COLORS[spec.data.indexOf(d) % COLORS.length]} strokeWidth="6" strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={-offsets[i]} />;
        })}
      </svg>
      <Legend spec={spec} total={total} />
    </div>
  );
}

function Bars({ spec }: { spec: ChartSpec }) {
  const max = Math.max(...spec.data.map((d) => Math.abs(d.value)), 1);
  return (
    <div className="space-y-3">
      {spec.data.map((d, i) => (
        <div key={d.label}>
          <div className="mb-1 flex justify-between text-sm"><span className="text-muted">{d.label}</span><span className="font-semibold tabular-nums text-ink">{fmt(d.value, spec.fmt)}</span></div>
          <div className="h-3 rounded-[4px] bg-sage-pale"><div className="h-3 rounded-[4px] transition-all duration-500" style={{ width: `${(Math.abs(d.value) / max) * 100}%`, background: COLORS[i % COLORS.length] }} /></div>
        </div>
      ))}
    </div>
  );
}

function LineChart({ spec }: { spec: ChartSpec }) {
  const pts = spec.data;
  if (pts.length < 2) return null;
  const W = 600, H = 200, P = 8;
  const max = Math.max(...pts.map((p) => p.value), 1), min = Math.min(0, ...pts.map((p) => p.value));
  const x = (i: number) => P + (i / (pts.length - 1)) * (W - 2 * P);
  const y = (v: number) => H - P - ((v - min) / (max - min || 1)) * (H - 2 * P);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-48 w-full" preserveAspectRatio="none" role="img" aria-label={spec.title ?? 'Trend'}>
        <path d={`${line} L${x(pts.length - 1)},${H - P} L${x(0)},${H - P} Z`} fill="#DCE0C9" fillOpacity="0.45" />
        <path d={line} fill="none" stroke="#3C4A2A" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1 flex justify-between text-xs text-muted"><span>{pts[0].label}</span><span>Peak {fmt(max, spec.fmt)}</span><span>{pts[pts.length - 1].label}</span></div>
    </div>
  );
}

export default function Chart({ spec }: { spec: ChartSpec }) {
  return (
    <div className="card p-5">
      {spec.title && <h3 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted">{spec.title}</h3>}
      {spec.type === 'donut' ? <Donut spec={spec} /> : spec.type === 'bar' ? <Bars spec={spec} /> : <LineChart spec={spec} />}
    </div>
  );
}
