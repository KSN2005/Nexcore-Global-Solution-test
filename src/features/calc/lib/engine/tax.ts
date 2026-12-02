import { INCOME_TAX, type RegimeCfg, type Slab, type SurchargeStep } from '../config/rates';

export function slabTax(income: number, slabs: Slab[]) {
  let prev = 0;
  let tax = 0;
  const rows: { from: number; to: number | null; rate: number; tax: number }[] = [];
  for (const sl of slabs) {
    const top = sl.upto ?? Infinity;
    if (income > prev) {
      const part = Math.min(income, top) - prev;
      const t = (part * sl.rate) / 100;
      tax += t;
      rows.push({ from: prev, to: sl.upto, rate: sl.rate, tax: t });
    }
    prev = top;
  }
  return { tax, rows };
}

function surchargeRate(income: number, steps: SurchargeStep[]) {
  let rate = 0;
  let threshold = 0;
  for (const s of steps) if (income > s.above) { rate = s.rate; threshold = s.above; }
  return { rate, threshold };
}

export interface TaxOut { taxable: number; base: number; rebate: number; surcharge: number; cess: number; total: number; slabRows: ReturnType<typeof slabTax>['rows'] }

export function computeTax(taxable: number, cfg: RegimeCfg, slabs: Slab[] = cfg.slabs): TaxOut {
  const ti = Math.max(0, Math.floor(taxable));
  const { tax: gross, rows } = slabTax(ti, slabs);
  let base = gross;
  let rebate = 0;
  if (ti <= cfg.rebate.incomeLimit) {
    rebate = Math.min(gross, cfg.rebate.max);
    base = gross - rebate;
  } else if (cfg.rebate.marginalRelief && gross > ti - cfg.rebate.incomeLimit) {
    rebate = gross - (ti - cfg.rebate.incomeLimit);
    base = ti - cfg.rebate.incomeLimit;
  }
  const { rate, threshold } = surchargeRate(ti, cfg.surcharge);
  let surcharge = (base * rate) / 100;
  if (rate > 0) {
    const atT = slabTax(threshold, slabs).tax;
    const prevRate = surchargeRate(threshold, cfg.surcharge).rate;
    const capped = atT * (1 + prevRate / 100) + (ti - threshold);
    if (base + surcharge > capped) surcharge = Math.max(0, capped - base);
  }
  const cess = ((base + surcharge) * INCOME_TAX.cessRate) / 100;
  return { taxable: ti, base, rebate, surcharge, cess, total: Math.round(base + surcharge + cess), slabRows: rows };
}
