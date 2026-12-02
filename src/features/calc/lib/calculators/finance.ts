import type { CalcDef } from '../types';
import { n } from '../format';
import { compound } from '../engine/finance';

export const finance: CalcDef[] = [
  {
    slug: 'fd-rd-calculator',
    title: 'Fixed Deposit (FD) Calculator',
    short: 'Get FD maturity value and total interest earned across quarterly, monthly, half-yearly, or yearly compounding.',
    category: 'finance',
    keywords: ['fd', 'fixed deposit', 'bank interest', 'maturity value', 'fd calculator'],
    fields: [
      { key: 'amount', label: 'Deposit amount', type: 'number', default: 100000, min: 1, prefix: '₹', slider: [5000, 10000000] },
      { key: 'rate', label: 'Interest rate (p.a.)', type: 'number', default: 7, min: 0, max: 20, step: 0.05, unit: '%' },
      { key: 'months', label: 'Tenure', type: 'number', default: 36, min: 1, max: 600, unit: 'months' },
      {
        key: 'freq',
        label: 'Compounding',
        type: 'select',
        default: '4',
        options: [
          { value: '4', label: 'Quarterly' },
          { value: '12', label: 'Monthly' },
          { value: '2', label: 'Half-yearly' },
          { value: '1', label: 'Yearly' },
        ],
      },
    ],
    compute: (v) => {
      const A = n(v, 'amount'), r = n(v, 'rate'), m = Math.round(n(v, 'months'));
      const freq = n(v, 'freq') || 4;
      const mat = compound(A, r, m / 12, freq);
      const interest = mat - A;
      return {
        primary: [
          { label: 'Maturity value', value: mat, fmt: 'inr', strong: true },
          { label: 'Deposit principal', value: A, fmt: 'inr' },
          { label: 'Interest earned', value: interest, fmt: 'inr' },
        ],
        breakdown: [
          { label: 'Tenure', value: m, fmt: 'months' },
          { label: 'Annual interest rate', value: r, fmt: 'pct' },
        ],
        chart: { type: 'donut', data: [{ label: 'Deposit', value: A }, { label: 'Interest', value: interest }], fmt: 'inr' },
        notes: [
          'Assumes cumulative FD where interest is reinvested until maturity; non-cumulative payout FDs pay simple periodic interest.',
          'Interest on FDs is taxable; bank TDS under section 194A may apply above statutory limits.',
        ],
      };
    },
  },
];
