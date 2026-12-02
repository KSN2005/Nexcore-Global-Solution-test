import type { CalcDef } from '../types';
import { b, n, s } from '../format';
import { INCOME_TAX, PAYROLL } from '../config/rates';
import { computeTax } from '../engine/tax';

export function payroll(gross: number, basic: number, capPf: boolean) {
  const { pf, esi } = PAYROLL;
  const pfWage = capPf ? Math.min(basic, pf.wageCeiling) : basic;
  const epsWage = Math.min(basic, pf.wageCeiling);
  const empPf = (pfWage * pf.employee) / 100;
  const eps = (epsWage * pf.eps) / 100;
  const erEpf = (pfWage * pf.employee) / 100 - eps;
  const edli = (Math.min(basic, pf.wageCeiling) * pf.edli) / 100;
  const admin = (pfWage * pf.admin) / 100;
  const esiOn = gross <= esi.wageLimit;
  const empEsi = esiOn ? (gross * esi.employee) / 100 : 0;
  const erEsi = esiOn ? (gross * esi.employer) / 100 : 0;
  return { empPf, eps, erEpf, edli, admin, empEsi, erEsi, esiOn, employerCost: eps + erEpf + edli + admin + erEsi };
}

export const business: CalcDef[] = [
  {
    slug: 'break-even-calculator',
    title: 'Break-even Calculator',
    short: 'Get the break-even units, revenue required, and contribution margin to cover fixed costs or hit target profit.',
    category: 'business',
    keywords: ['break even', 'break-even', 'contribution margin', 'fixed cost', 'variable cost'],
    fields: [
      { key: 'fixed', label: 'Fixed costs (period)', type: 'number', default: 500000, min: 0, prefix: '₹' },
      { key: 'price', label: 'Selling price per unit', type: 'number', default: 1000, min: 0.01, prefix: '₹' },
      { key: 'var', label: 'Variable cost per unit', type: 'number', default: 600, min: 0, prefix: '₹' },
      { key: 'target', label: 'Target profit', type: 'number', default: 0, min: 0, prefix: '₹' },
    ],
    compute: (v) => {
      const price = n(v, 'price');
      const cm = price - n(v, 'var');
      const units = cm > 0 ? Math.ceil((n(v, 'fixed') + n(v, 'target')) / cm) : NaN;
      return {
        primary: [
          { label: n(v, 'target') > 0 ? 'Units for target profit' : 'Break-even units', value: units, fmt: 'num', strong: true },
          { label: 'Break-even revenue', value: units * price, fmt: 'inr' },
          { label: 'Contribution margin', value: price > 0 ? (cm / price) * 100 : NaN, fmt: 'pct' },
        ],
        breakdown: [{ label: 'Contribution per unit', value: cm, fmt: 'inr' }],
        warning: cm <= 0 ? 'Selling price must exceed variable cost to break even.' : undefined,
      };
    },
  },
  {
    slug: 'salary-ctc-to-in-hand-calculator',
    title: 'Salary CTC to In-Hand Calculator',
    short: 'Get estimated monthly in-hand salary and annual take-home after PF, gratuity, professional tax, and income tax.',
    category: 'business',
    estimate: true,
    keywords: ['ctc', 'in hand salary', 'take home', 'salary calculator', 'net salary'],
    sources: [...INCOME_TAX.source, ...PAYROLL.source],
    taxInfo: {
      period: `FY ${INCOME_TAX.fy} (AY ${INCOME_TAX.ay}) income tax · EPF & MP Act 1952`,
      reviewed: '30 Nov 2026',
      unsupported: 'Excludes HRA/LTA exemptions, ESIC (where monthly gross <= ₹21,000), employer PF admin charges/EDLI, employer NPS, variable-pay timing, and FY 2026-27 tax revisions.',
    },
    fields: [
      { key: 'ctc', label: 'Annual CTC', type: 'number', default: 1200000, min: 1, prefix: '₹', slider: [200000, 10000000] },
      { key: 'variable', label: 'Variable / bonus (in CTC)', type: 'number', default: 0, min: 0, prefix: '₹' },
      { key: 'basicPct', label: 'Basic as % of CTC', type: 'number', default: 40, min: 10, max: 100, unit: '%' },
      { key: 'pfCap', label: 'PF on ₹15,000 wage ceiling', type: 'toggle', default: true },
      { key: 'gratuity', label: 'Gratuity included in CTC', type: 'toggle', default: true },
      { key: 'pt', label: 'Professional tax / month', type: 'number', default: PAYROLL.defaultProfessionalTaxMonthly, min: 0, max: 2500, prefix: '₹', help: 'Varies by state.' },
      { key: 'regime', label: 'Tax regime', type: 'select', default: 'new', options: [{ value: 'new', label: 'New regime' }, { value: 'old', label: 'Old regime' }] },
      { key: 'd80c', label: 'Other 80C investments', type: 'number', default: 0, min: 0, prefix: '₹', showIf: (v) => v.regime === 'old', help: 'Employee PF is auto-added; 80C capped at ₹1.5 lakh.' },
      { key: 'otherDed', label: 'Other deductions (80D, HRA, 24b…)', type: 'number', default: 0, min: 0, prefix: '₹', showIf: (v) => v.regime === 'old' },
    ],
    compute: (v) => {
      const ctc = n(v, 'ctc'), basic = (ctc * n(v, 'basicPct')) / 100;
      const pfWageM = b(v, 'pfCap') ? Math.min(basic / 12, PAYROLL.pf.wageCeiling) : basic / 12;
      const pfYear = pfWageM * 12 * (PAYROLL.pf.employee / 100);
      const grat = b(v, 'gratuity') ? (basic * PAYROLL.gratuityPct) / 100 : 0;
      const gross = ctc - pfYear - grat;
      const pt = n(v, 'pt') * 12;
      const old = s(v, 'regime') === 'old';
      const cfg = old ? INCOME_TAX.oldRegime : INCOME_TAX.newRegime;
      const ded = old ? Math.min(pfYear + n(v, 'd80c'), INCOME_TAX.deductionCaps.s80C) + n(v, 'otherDed') + pt : 0;
      const taxOn = (g: number) => computeTax(Math.max(0, g - cfg.stdDeduction - ded), cfg).total;
      const t = { total: taxOn(gross) };
      const takeHome = gross - pfYear - pt - t.total;
      const fixed = gross - n(v, 'variable');
      const monthly = (fixed - pfYear - pt - taxOn(fixed)) / 12;
      return {
        primary: [{ label: 'Monthly in-hand (fixed)', value: monthly, fmt: 'inr', strong: true }, { label: 'Annual take-home', value: takeHome, fmt: 'inr' }, { label: 'Annual income tax', value: t.total, fmt: 'inr' }],
        breakdown: [{ label: 'Basic salary', value: basic, fmt: 'inr' }, { label: 'Gross salary', value: gross, fmt: 'inr' }, { label: 'Employer PF', value: pfYear, fmt: 'inr' }, { label: 'Gratuity', value: grat, fmt: 'inr' }, { label: 'Employee PF', value: pfYear, fmt: 'inr' }, { label: 'Professional tax', value: pt, fmt: 'inr' }, { label: 'Income tax (incl. cess)', value: t.total, fmt: 'inr' }],
        chart: { type: 'donut', title: 'Where your CTC goes', data: [{ label: 'Take-home', value: takeHome }, { label: 'Income tax', value: t.total }, { label: 'PF (both)', value: pfYear * 2 }, { label: 'Gratuity', value: grat }, { label: 'Prof. tax', value: pt }], fmt: 'inr' },
        notes: [
          'Monthly in-hand excludes variable pay. Professional tax is deductible only under the old regime.',
          'Allowances (HRA/LTA), ESIC, reimbursements and employer NPS are not modelled.',
        ],
      };
    },
  },
];
