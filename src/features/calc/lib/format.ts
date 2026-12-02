import type { Fmt, Values } from './types';

const nf = new Map<string, Intl.NumberFormat>();
function getNf(key: string, make: () => Intl.NumberFormat) {
  let f = nf.get(key);
  if (!f) { f = make(); nf.set(key, f); }
  return f;
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function money(v: number, currency = 'INR'): string {
  const r = round2(v);
  const dec = Number.isInteger(r) ? 0 : 2;
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return getNf(`${currency}${dec}`, () =>
    new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: dec, maximumFractionDigits: dec }),
  ).format(r);
}

export function fmt(v: number | string, f: Fmt = 'num'): string {
  if (typeof v === 'string') return v;
  if (!Number.isFinite(v)) return '—';
  if (f === 'inr') return money(v);
  if (f.startsWith('cur:')) return money(v, f.slice(4));
  if (f === 'pct') return `${round2(v).toLocaleString('en-IN')}%`;
  if (f === 'ratio') return `${round2(v).toFixed(2)} : 1`;
  if (f === 'months') return `${Math.round(v)} month${Math.round(v) === 1 ? '' : 's'}`;
  if (f === 'years') return `${round2(v)} yr${round2(v) === 1 ? '' : 's'}`;
  return round2(v).toLocaleString('en-IN');
}

export const n = (v: Values, k: string): number => {
  const x = typeof v[k] === 'number' ? (v[k] as number) : parseFloat(String(v[k] ?? ''));
  return Number.isFinite(x) ? x : 0;
};
export const s = (v: Values, k: string): string => String(v[k] ?? '');
export const b = (v: Values, k: string): boolean => v[k] === true || v[k] === 'true';
