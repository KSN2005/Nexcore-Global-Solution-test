import { test } from 'vitest';
import assert from 'node:assert/strict';
import { compound } from '@/features/calc/lib/engine/finance';
import { computeTax } from '@/features/calc/lib/engine/tax';
import { INCOME_TAX } from '@/features/calc/lib/config/rates';
import { CALCULATORS, getCalc } from '@/features/calc/lib/calculators';
import type { Values } from '@/features/calc/lib/types';

const near = (a: number, b: number, tol = 0.02) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);
const defaults = (slug: string, over: Values = {}): Values => ({ ...Object.fromEntries((getCalc(slug)!.fields ?? []).map((f) => [f.key, f.default])), ...over });
const run = (slug: string, over: Values = {}) => getCalc(slug)!.compute!(defaults(slug, over));

const RETAINED_SLUGS = [
  'fd-rd-calculator',
  'gst-calculator',
  'income-tax-calculator',
  'tds-calculator',
  'depreciation-calculator',
  'gst-late-fee-interest-calculator',
  'break-even-calculator',
  'salary-ctc-to-in-hand-calculator',
] as const;

const RETIRED_SLUGS = [
  'emi-calculator',
  'loan-eligibility-calculator',
  'sip-lumpsum-calculator',
  'compound-simple-interest-calculator',
  'loan-prepayment-calculator',
  'roi-calculator',
  'hra-exemption-calculator',
  'advance-tax-calculator',
  'capital-gains-calculator',
  'profit-margin-markup-calculator',
  'working-capital-calculator',
  'business-valuation-calculator',
  'startup-runway-calculator',
  'payroll-pf-esi-calculator',
  'invoice-gst-calculator',
  'currency-converter',
] as const;

test('catalogue exposes strictly the 8 retained calculators and retires the other 16', () => {
  assert.equal(CALCULATORS.length, 8);
  assert.deepEqual(new Set(CALCULATORS.map((c) => c.slug)), new Set(RETAINED_SLUGS));
  assert.ok(CALCULATORS.every((c) => c.short.trim().length >= 20 && !c.sample));
  for (const slug of RETIRED_SLUGS) {
    assert.equal(getCalc(slug), undefined, `${slug} should be retired`);
  }
  for (const slug of ['gst-calculator', 'income-tax-calculator', 'tds-calculator', 'depreciation-calculator', 'gst-late-fee-interest-calculator', 'salary-ctc-to-in-hand-calculator']) {
    const c = getCalc(slug)!;
    assert.ok(c.sources?.length, `${slug} missing official sources`);
    assert.ok(c.taxInfo?.period && c.taxInfo?.reviewed && c.taxInfo?.unsupported, `${slug} missing period/reviewed/unsupported`);
  }
});

test('1. GST Calculator: worked example, CGST/SGST vs IGST, 0% edge case & inclusive/exclusive round-trip', () => {
  const ex = run('gst-calculator', { amount: 10_000, mode: 'exclusive', rate: '18', supply: 'intra' });
  assert.equal(ex.primary[0].value, 11_800);
  assert.equal(ex.primary[1].value, 10_000);
  assert.equal(ex.primary[2].value, 1_800);
  assert.equal(ex.breakdown?.[0].value, 900);
  assert.equal(ex.breakdown?.[1].value, 900);

  // Round-trip: adding then removing GST recovers original base within rounding
  for (const rate of ['0', '5', '18', '40']) {
    const base = 12_345.67;
    const added = run('gst-calculator', { amount: base, mode: 'exclusive', rate });
    const extracted = run('gst-calculator', { amount: added.primary[0].value, mode: 'inclusive', rate });
    near(extracted.primary[1].value as number, base, 0.01);
  }
  // Custom rate round-trip (12%)
  const addedCustom = run('gst-calculator', { amount: 5000, mode: 'exclusive', rate: 'custom', custom: 12 });
  const backCustom = run('gst-calculator', { amount: addedCustom.primary[0].value, mode: 'inclusive', rate: 'custom', custom: 12 });
  near(backCustom.primary[1].value as number, 5000, 0.01);

  // Edge case: zero amount
  const zero = run('gst-calculator', { amount: 0, mode: 'inclusive', rate: '18' });
  assert.equal(zero.primary[0].value, 0);
  assert.equal(zero.primary[2].value, 0);
});

test('2. Income Tax Calculator (ITR Estimate): worked example and marginal relief edge case', () => {
  const salaried1575 = run('income-tax-calculator', { income: 1_575_000, salaried: true });
  assert.equal(salaried1575.primary[0].value, 109_200); // taxable 15L -> 1,05,000 + 4% cess

  assert.equal(computeTax(1_200_000, INCOME_TAX.newRegime).total, 0);
  assert.equal(computeTax(1_210_000, INCOME_TAX.newRegime).total, 10_400); // 87A marginal relief
  assert.equal(computeTax(500_000, INCOME_TAX.oldRegime).total, 0);
  assert.equal(computeTax(1_000_000, INCOME_TAX.oldRegime).total, 117_000);
  assert.equal(computeTax(5_010_000, INCOME_TAX.newRegime).total, 1_133_600); // surcharge marginal relief
});

test('3. TDS Calculator: worked example, 194C single vs aggregate threshold & no-PAN 206AA edge case', () => {
  const prof = run('tds-calculator', { section: '194J-prof', amount: 100_000, aggregate: 100_000, pan: true });
  assert.equal(prof.primary[0].value, 10_000);
  assert.equal(prof.primary[1].value, 90_000);

  // 194C: ₹25k single + ₹80k aggregate crosses neither ₹30k single nor ₹1L aggregate
  const below194C = run('tds-calculator', { section: '194C-oth', amount: 25_000, aggregate: 80_000, pan: true });
  assert.equal(below194C.primary[0].value, 0);
  // 194C: ₹35k single crosses ₹30k single even when aggregate is ₹35k
  const single194C = run('tds-calculator', { section: '194C-oth', amount: 35_000, aggregate: 35_000, pan: true });
  assert.equal(single194C.primary[0].value, 700);

  // No-PAN 206AA applies 20%
  const noPan = run('tds-calculator', { section: '194J-prof', amount: 100_000, aggregate: 100_000, pan: false });
  assert.equal(noPan.primary[0].value, 20_000);
  assert.ok(noPan.warning);
});

test('4. Fixed Deposit (FD) Calculator: quarterly compounding worked example & 0% rate edge case', () => {
  near(compound(100_000, 8, 1, 4), 108_243.22, 0.01);
  const fd = run('fd-rd-calculator', { amount: 100_000, rate: 8, months: 12, freq: '4' });
  near(fd.primary[0].value as number, 108_243.22, 0.01);
  near(fd.primary[2].value as number, 8_243.22, 0.01);

  const zeroRate = run('fd-rd-calculator', { amount: 100_000, rate: 0, months: 12, freq: '4' });
  assert.equal(zeroRate.primary[0].value, 100_000);
  assert.equal(zeroRate.primary[2].value, 0);
});

test('5. Depreciation Calculator: WDV half-year rule, SLM worked example & salvage > cost edge case', () => {
  const wdvHalf = run('depreciation-calculator', { cost: 1_000_000, method: 'wdv', rate: 15, life: 1, half: true });
  assert.equal(wdvHalf.primary[2].value, 75_000);
  assert.equal(wdvHalf.primary[1].value, 925_000);

  const slm = run('depreciation-calculator', { cost: 1_000_000, method: 'slm', salvage: 50_000, life: 10, half: false });
  assert.equal(slm.primary[2].value, 95_000);
  assert.equal(slm.primary[1].value, 50_000);

  const badSalvage = run('depreciation-calculator', { cost: 100_000, method: 'slm', salvage: 150_000, life: 5 });
  assert.equal(badSalvage.primary[0].value, 0);
  assert.ok(badSalvage.warning);
});

test('6. GST Late Fee Calculator: worked example with sec 50 interest, Nil cap & zero-delay edge case', () => {
  const res = run('gst-late-fee-interest-calculator', { days: 30, nil: false, turnover: 10_000_000, liability: 50_000 });
  assert.equal(res.primary[1].value, 1500); // 30 * 50, cap 2000
  near(res.primary[2].value as number, (50_000 * 18 * 30) / 36500, 0.01);

  assert.equal(run('gst-late-fee-interest-calculator', { days: 30, nil: true }).primary[1].value, 500);
  assert.equal(run('gst-late-fee-interest-calculator', { days: 400, nil: false, turnover: 60_000_000, liability: 0 }).primary[1].value, 10_000);

  const zeroDays = run('gst-late-fee-interest-calculator', { days: 0, nil: false, turnover: 10_000_000, liability: 50_000 });
  assert.equal(zeroDays.primary[0].value, 0);
});

test('7. Break-even Calculator: target profit worked example & price <= variable edge case', () => {
  const be = run('break-even-calculator', { fixed: 500_000, price: 1000, var: 600, target: 100_000 });
  assert.equal(be.primary[0].value, 1500);
  assert.equal(be.primary[1].value, 1_500_000);
  assert.equal(be.primary[2].value, 40);

  const nonPos = run('break-even-calculator', { fixed: 500_000, price: 500, var: 600, target: 0 });
  assert.ok(Number.isNaN(nonPos.primary[0].value as number));
  assert.ok(nonPos.warning);
});

test('8. Salary CTC to In-Hand Calculator: 12L CTC worked example & variable pay edge case', () => {
  // 12L CTC, 40% basic = 4.8L, PF capped at 15k/mo = 21,600/yr, gratuity 4.81%*4.8L = 23,088
  // Gross = 11,55,312, New regime taxable 10,80,312 -> Tax 0; takeHome = 11,31,312 -> 94,276/mo
  const ctc12 = run('salary-ctc-to-in-hand-calculator', { ctc: 1_200_000, variable: 0, basicPct: 40, pfCap: true, gratuity: true, pt: 200, regime: 'new' });
  near(ctc12.primary[2].value as number, 0, 0.01);
  near(ctc12.primary[1].value as number, 1_131_312, 1);
  near(ctc12.primary[0].value as number, 94_276, 1);

  const withVar = run('salary-ctc-to-in-hand-calculator', { ctc: 1_200_000, variable: 200_000, basicPct: 40, pfCap: true, gratuity: true, pt: 200, regime: 'new' });
  assert.ok((withVar.primary[0].value as number) * 12 < (withVar.primary[1].value as number));
});

test('every retained calculator returns finite headline with defaults and tolerates min/zero inputs', () => {
  for (const c of CALCULATORS) {
    const r = c.compute!(defaults(c.slug));
    const v = r.primary[0].value;
    assert.ok(typeof v === 'string' || Number.isFinite(v), `${c.slug} headline not finite`);
    const zeroed = defaults(c.slug, Object.fromEntries((c.fields ?? []).filter((f) => f.type === 'number').map((f) => [f.key, f.min ?? 0])));
    assert.doesNotThrow(() => c.compute!(zeroed), c.slug);
  }
});
