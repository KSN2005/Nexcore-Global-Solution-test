import type { CalcDef, Fmt, Line, Values } from '../types';
import { b, n, s } from '../format';
import { DEPRECIATION, GST, INCOME_TAX, TDS } from '../config/rates';
import { computeTax } from '../engine/tax';

const gstRateOpts = [...GST.rates.map((r) => ({ value: String(r), label: `${r}%` })), { value: 'custom', label: 'Custom rate' }];
const supplyOpts = [{ value: 'intra', label: 'Intra-state (CGST + SGST)' }, { value: 'inter', label: 'Inter-state (IGST)' }];
const rateNote = `Rates for FY ${INCOME_TAX.fy} (AY ${INCOME_TAX.ay}). Verify against the current Finance Act before filing.`;

export function gstSplit(tax: number, supply: string): Line[] {
  return supply === 'inter' ? [{ label: 'IGST', value: tax, fmt: 'inr' }] : [{ label: 'CGST', value: tax / 2, fmt: 'inr' }, { label: 'SGST / UTGST', value: tax / 2, fmt: 'inr' }];
}

export function taxBothRegimes(v: Values, gross: number, salaried: boolean) {
  const caps = INCOME_TAX.deductionCaps;
  const oldDed =
    Math.min(n(v, 'd80c'), caps.s80C) + n(v, 'd80d') + Math.min(n(v, 'nps'), caps.s80CCD1B) +
    Math.min(n(v, 'homeLoan'), caps.s24bSelfOccupied) + n(v, 'hra') + n(v, 'otherDed');
  const newTaxable = Math.max(0, gross - (salaried ? INCOME_TAX.newRegime.stdDeduction : 0));
  const oldTaxable = Math.max(0, gross - (salaried ? INCOME_TAX.oldRegime.stdDeduction : 0) - oldDed);
  const oldSlabs = INCOME_TAX.oldRegimeSlabsByAge[s(v, 'age') || 'below60'];
  return { nw: computeTax(newTaxable, INCOME_TAX.newRegime), old: computeTax(oldTaxable, INCOME_TAX.oldRegime, oldSlabs), oldDed };
}

const dedFields = [
  { key: 'd80c', label: '80C investments (PF, ELSS, LIC…)', cap: INCOME_TAX.deductionCaps.s80C },
  { key: 'd80d', label: '80D health insurance' },
  { key: 'nps', label: '80CCD(1B) NPS', cap: INCOME_TAX.deductionCaps.s80CCD1B },
  { key: 'homeLoan', label: 'Home loan interest (24b)', cap: INCOME_TAX.deductionCaps.s24bSelfOccupied },
  { key: 'hra', label: 'HRA exemption' },
  { key: 'otherDed', label: 'Other deductions' },
].map((d) => ({ key: d.key, label: d.label, type: 'number' as const, default: 0, min: 0, prefix: '₹', help: d.cap ? `Old regime only. Capped at ₹${d.cap.toLocaleString('en-IN')}.` : 'Old regime only.' }));

export const tax: CalcDef[] = [
  {
    slug: 'gst-calculator',
    title: 'GST Calculator',
    short: 'Get GST payable, taxable base value, invoice total, and CGST/SGST or IGST split in both directions.',
    category: 'tax',
    keywords: ['gst', 'gst inclusive', 'gst exclusive', 'cgst', 'sgst', 'igst'],
    sources: GST.source,
    taxInfo: {
      period: 'From 22 Sep 2025 (CBIC rate rationalisation)',
      reviewed: '30 Nov 2026',
      unsupported: 'HSN/SAC-specific exemptions, Compensation Cess, reverse charge (RCM), and Composition Scheme rates are not inferred—enter a verified rate if different.',
    },
    fields: [
      { key: 'amount', label: 'Amount', type: 'number', default: 10000, min: 0, prefix: '₹' },
      { key: 'mode', label: 'Amount is', type: 'select', default: 'exclusive', options: [{ value: 'exclusive', label: 'Exclusive of GST (add GST)' }, { value: 'inclusive', label: 'Inclusive of GST (remove GST)' }] },
      { key: 'rate', label: 'GST rate', type: 'select', default: '18', options: gstRateOpts },
      { key: 'custom', label: 'Custom GST rate', type: 'number', default: 12, min: 0, max: 100, step: 0.01, unit: '%', showIf: (v) => v.rate === 'custom' },
      { key: 'supply', label: 'Supply type', type: 'select', default: 'intra', options: supplyOpts },
    ],
    compute: (v) => {
      const A = n(v, 'amount');
      const r = s(v, 'rate') === 'custom' ? n(v, 'custom') : n(v, 'rate');
      const base = s(v, 'mode') === 'inclusive' ? (A * 100) / (100 + r) : A;
      const g = (base * r) / 100;
      return {
        primary: [{ label: 'Total (incl. GST)', value: base + g, fmt: 'inr', strong: true }, { label: 'Taxable value', value: base, fmt: 'inr' }, { label: `GST @ ${r}%`, value: g, fmt: 'inr' }],
        breakdown: gstSplit(g, s(v, 'supply')),
        chart: { type: 'donut', data: [{ label: 'Taxable value', value: base }, { label: 'GST', value: g }], fmt: 'inr' },
        notes: ['GST slabs were rationalised from 22 Sep 2025 (mainly 5%, 18% and 40%). Some items carry special rates; confirm HSN/SAC rate.'],
      };
    },
  },
  {
    slug: 'income-tax-calculator',
    title: 'Income Tax Calculator (ITR Estimate)',
    short: 'Get your estimated ITR tax under Old vs New regimes with 87A rebate, surcharge, marginal relief, and 4% cess.',
    category: 'tax',
    estimate: true,
    keywords: ['income tax', 'itr estimate', 'old regime', 'new regime', '115bac', 'tax slab', 'rebate 87a'],
    sources: INCOME_TAX.source,
    taxInfo: {
      period: `FY ${INCOME_TAX.fy} (AY ${INCOME_TAX.ay}) · Finance Act 2025`,
      reviewed: '30 Nov 2026',
      unsupported: 'Models resident individual regular slab tax only. FY 2026-27 amendments, NRI status, HUF/firm/company rates, and special-rate incomes (capital gains 111A/112/112A, VDA 115BBH, winnings) are not supported.',
    },
    fields: [
      { key: 'income', label: 'Gross annual income', type: 'number', default: 1500000, min: 0, prefix: '₹', slider: [0, 10000000] },
      { key: 'salaried', label: 'Salaried / pensioner (standard deduction)', type: 'toggle', default: true },
      { key: 'age', label: 'Age group (old regime)', type: 'select', default: 'below60', options: [{ value: 'below60', label: 'Below 60' }, { value: 'senior', label: '60 – 79' }, { value: 'superSenior', label: '80 and above' }] },
      ...dedFields,
    ],
    compute: (v) => {
      const { nw, old, oldDed } = taxBothRegimes(v, n(v, 'income'), b(v, 'salaried'));
      const better = nw.total <= old.total ? 'New Regime' : 'Old Regime';
      return {
        primary: [
          { label: 'New regime tax', value: nw.total, fmt: 'inr', strong: better === 'New Regime' },
          { label: 'Old regime tax', value: old.total, fmt: 'inr', strong: better === 'Old Regime' },
          { label: `You save with ${better}`, value: Math.abs(nw.total - old.total), fmt: 'inr' },
        ],
        breakdown: [
          { label: 'New: taxable income', value: nw.taxable, fmt: 'inr' }, { label: 'New: slab tax', value: nw.base + nw.rebate, fmt: 'inr' },
          { label: 'New: rebate 87A / relief', value: -nw.rebate, fmt: 'inr' }, { label: 'New: surcharge', value: nw.surcharge, fmt: 'inr' }, { label: 'New: cess 4%', value: nw.cess, fmt: 'inr' },
          { label: 'Old: deductions claimed', value: oldDed, fmt: 'inr' }, { label: 'Old: taxable income', value: old.taxable, fmt: 'inr' },
          { label: 'Old: rebate 87A', value: -old.rebate, fmt: 'inr' }, { label: 'Old: surcharge', value: old.surcharge, fmt: 'inr' }, { label: 'Old: cess 4%', value: old.cess, fmt: 'inr' },
        ],
        chart: { type: 'bar', title: 'Tax by regime', data: [{ label: 'New regime', value: nw.total }, { label: 'Old regime', value: old.total }], fmt: 'inr' },
        table: { title: 'New regime slab-wise tax', columns: ['Slab', 'Rate', 'Tax'], rows: nw.slabRows.map((r) => [`₹${r.from.toLocaleString('en-IN')} – ${r.to ? '₹' + r.to.toLocaleString('en-IN') : 'above'}`, `${r.rate}%`, r.tax]), fmts: [undefined, undefined, 'inr'] },
        notes: [rateNote, 'Special-rate income (capital gains, lottery, VDA) and NRI/corporate rules are not included. Surcharge marginal relief is applied.'],
      };
    },
  },
  {
    slug: 'tds-calculator',
    title: 'TDS Calculator',
    short: 'Get the TDS to deduct, net payable amount, threshold check, and higher sec 206AA rate when PAN is missing.',
    category: 'tax',
    estimate: true,
    keywords: ['tds', '194j', '194c', '194i', '194h', '194q', 'tax deducted at source'],
    sources: TDS.source,
    taxInfo: {
      period: 'FY 2025-26 · Finance Act 2025',
      reviewed: '30 Nov 2026',
      unsupported: 'Sec 192 salary TDS, sec 194-IA property TDS, sec 195 non-resident TDS, lower-deduction certificates (sec 197), non-bank 194A (₹10,000 limit), and senior-citizen 194A (₹1,00,000 limit) are not supported.',
    },
    fields: [
      { key: 'section', label: 'Nature of payment', type: 'select', default: '194J-prof', options: TDS.sections.map((x) => ({ value: x.id, label: x.label })) },
      { key: 'amount', label: 'Payment amount', type: 'number', default: 100000, min: 0, prefix: '₹' },
      { key: 'aggregate', label: 'Aggregate / period paid (incl. this)', type: 'number', default: 100000, min: 0, prefix: '₹', help: 'For 194I use monthly rent; for others use FY aggregate.' },
      { key: 'pan', label: 'Payee has furnished valid PAN', type: 'toggle', default: true },
    ],
    compute: (v) => {
      const sec = TDS.sections.find((x) => x.id === s(v, 'section')) ?? TDS.sections[0];
      const A = n(v, 'amount');
      const agg = Math.max(n(v, 'aggregate'), A);
      const above = sec.aggThreshold ? A > sec.threshold || agg > sec.aggThreshold : agg > sec.threshold;
      const rate = b(v, 'pan') ? sec.rate : Math.max(sec.rate, sec.noPanRate ?? TDS.noPanRate);
      const base = sec.id === '194Q' ? Math.max(0, Math.min(A, agg - sec.threshold)) : A;
      const t = above ? (base * rate) / 100 : 0;
      return {
        primary: [{ label: 'TDS to deduct', value: t, fmt: 'inr', strong: true }, { label: 'Net payable to payee', value: A - t, fmt: 'inr' }, { label: 'Applicable rate', value: above ? rate : 0, fmt: 'pct' }],
        breakdown: [{ label: 'Section', value: sec.label }, { label: 'Threshold', value: sec.thresholdNote }, { label: 'Threshold crossed', value: above ? 'Yes' : 'No' }],
        warning: !b(v, 'pan') ? 'Without PAN, TDS applies at the higher rate (sec 206AA).' : undefined,
        notes: ['TDS on salary (sec 192) follows slab rates — use the Income Tax calculator (ITR Estimate).', 'Thresholds and rates reflect Finance Act 2025; verify for the applicable FY.'],
      };
    },
  },
  {
    slug: 'depreciation-calculator',
    title: 'Depreciation Calculator',
    short: 'Get Year-1 depreciation, total depreciation, closing book value, and an annual WDV or SLM schedule.',
    category: 'tax',
    keywords: ['depreciation', 'slm', 'wdv', 'straight line', 'written down value', 'companies act'],
    sources: DEPRECIATION.source,
    taxInfo: {
      period: 'Income-tax Act sec. 32 (WDV) & Companies Act 2013 Schedule II (SLM)',
      reviewed: '30 Nov 2026',
      unsupported: 'Additional 20% manufacturing depreciation (sec 32(1)(iia)), mid-year asset block disposals, and multi-shift Companies Act overrides are not modelled.',
    },
    fields: [
      { key: 'cost', label: 'Asset cost', type: 'number', default: 1000000, min: 1, prefix: '₹' },
      { key: 'method', label: 'Method', type: 'select', default: 'wdv', options: [{ value: 'wdv', label: 'Written Down Value (WDV)' }, { value: 'slm', label: 'Straight Line (SLM)' }] },
      { key: 'rate', label: 'Depreciation rate (WDV)', type: 'number', default: 15, min: 0.01, max: 100, step: 0.01, unit: '%', showIf: (v) => v.method === 'wdv' },
      { key: 'salvage', label: 'Residual value (SLM)', type: 'number', default: 50000, min: 0, prefix: '₹', showIf: (v) => v.method === 'slm' },
      { key: 'life', label: 'Useful life / years to show', type: 'number', default: 10, min: 1, max: 60, unit: 'yrs' },
      { key: 'half', label: 'Put to use < 180 days in year 1 (half rate)', type: 'toggle', default: false },
    ],
    compute: (v) => {
      const cost = n(v, 'cost'), life = Math.round(n(v, 'life'));
      const rows: (string | number)[][] = [];
      let bv = cost, total = 0;
      const slm = s(v, 'method') === 'slm';
      const annual = slm ? (cost - n(v, 'salvage')) / life : 0;
      for (let y = 1; y <= life; y++) {
        let d = slm ? annual : (bv * n(v, 'rate')) / 100;
        if (y === 1 && b(v, 'half')) d /= 2;
        if (slm) d = Math.min(d, bv - n(v, 'salvage'));
        d = Math.max(0, d);
        bv -= d; total += d;
        rows.push([y, bv + d, d, bv]);
      }
      return {
        primary: [{ label: 'Total depreciation', value: total, fmt: 'inr', strong: true }, { label: 'Closing book value', value: bv, fmt: 'inr' }, { label: 'Year-1 depreciation', value: (rows[0]?.[2] as number) ?? 0, fmt: 'inr' }],
        chart: { type: 'line', title: 'Book value', data: rows.map((r) => ({ label: `Y${r[0]}`, value: r[3] as number })), fmt: 'inr' },
        table: { title: 'Depreciation schedule', columns: ['Year', 'Opening', 'Depreciation', 'Closing'], rows, fmts: [undefined, 'inr', 'inr', 'inr'] as (Fmt | undefined)[] },
        warning: slm && n(v, 'salvage') > cost ? 'Residual value exceeds cost.' : undefined,
        notes: ['Income-tax Act uses block-of-assets WDV rates; Companies Act Schedule II uses useful lives. Pick the rate that applies.'],
      };
    },
  },
  {
    slug: 'gst-late-fee-interest-calculator',
    title: 'GST Late Fee Calculator',
    short: 'Get the capped GSTR-3B late fee (CGST + SGST split), 18% section 50 interest, and total payable.',
    category: 'tax',
    estimate: true,
    keywords: ['gst late fee', 'gstr-3b', 'gst interest', 'section 50', 'penalty'],
    sources: GST.lateFee.source,
    taxInfo: {
      period: 'GSTR-3B · CBIC Notif. 19/2021-CT (w.e.f. 1 Jun 2021) & Sec 50 CGST Act',
      reviewed: '30 Nov 2026',
      unsupported: 'Covers regular monthly GSTR-3B delays and Nil returns. GSTR-1, GSTR-9/9C annual returns, QRMP quarterly caps, and conditional amnesty waivers are not supported.',
    },
    fields: [
      { key: 'days', label: 'Days of delay', type: 'number', default: 30, min: 0, max: 3650, unit: 'days' },
      { key: 'nil', label: 'Nil return', type: 'toggle', default: false },
      { key: 'turnover', label: 'Aggregate turnover (previous FY)', type: 'number', default: 10000000, min: 0, prefix: '₹', showIf: (v) => !b(v, 'nil') },
      { key: 'liability', label: 'Net tax paid in cash (late)', type: 'number', default: 50000, min: 0, prefix: '₹', showIf: (v) => !b(v, 'nil') },
    ],
    compute: (v) => {
      const L = GST.lateFee, d = Math.round(n(v, 'days')), nil = b(v, 'nil');
      const cap = nil ? L.nilCap : (L.caps.find((c) => c.uptoTurnover === null || n(v, 'turnover') <= c.uptoTurnover) ?? L.caps[L.caps.length - 1]).cap;
      const fee = Math.min(d * (nil ? L.perDayNil : L.perDay), cap);
      const interest = nil ? 0 : (n(v, 'liability') * L.interestRate * d) / 36500;
      return {
        primary: [{ label: 'Total payable', value: fee + interest, fmt: 'inr', strong: true }, { label: 'Late fee', value: fee, fmt: 'inr' }, { label: `Interest @ ${L.interestRate}%`, value: interest, fmt: 'inr' }],
        breakdown: [{ label: 'Late fee – CGST', value: fee / 2, fmt: 'inr' }, { label: 'Late fee – SGST', value: fee / 2, fmt: 'inr' }, { label: 'Maximum late fee cap', value: cap, fmt: 'inr' }],
        notes: ['Interest under sec 50 is on the net cash liability only.', 'Late fee caps reflect CBIC Notification 19/2021-CT for GSTR-3B; verify for other return types.'],
      };
    },
  },
];
