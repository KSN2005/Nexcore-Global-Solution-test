export function emi(P: number, annualRate: number, months: number): number {
  if (months <= 0 || P < 0) return NaN;
  const r = annualRate / 1200;
  if (r === 0) return P / months;
  const f = (1 + r) ** months;
  return (P * r * f) / (f - 1);
}

export interface AmortRow { month: number; interest: number; principal: number; prepay: number; balance: number }

export function amortize(P: number, annualRate: number, payment: number, prepay: Record<number, number> = {}, maxMonths = 1200) {
  const r = annualRate / 1200;
  const rows: AmortRow[] = [];
  let bal = P;
  let totalInterest = 0;
  for (let m = 1; bal > 0.005 && m <= maxMonths; m++) {
    const interest = bal * r;
    const principal = Math.min(payment - interest, bal);
    if (principal <= 0) break;
    bal -= principal;
    const pp = Math.min(prepay[m] ?? 0, bal);
    bal -= pp;
    totalInterest += interest;
    rows.push({ month: m, interest, principal, prepay: pp, balance: Math.max(bal, 0) });
  }
  return { rows, totalInterest, months: rows.length };
}

export function yearly(rows: AmortRow[]) {
  const out: { year: number; interest: number; principal: number; balance: number }[] = [];
  rows.forEach((r) => {
    const y = Math.ceil(r.month / 12);
    const cur = out[y - 1] ?? (out[y - 1] = { year: y, interest: 0, principal: 0, balance: 0 });
    cur.interest += r.interest;
    cur.principal += r.principal + r.prepay;
    cur.balance = r.balance;
  });
  return out;
}

export function maxLoanForEmi(payment: number, annualRate: number, months: number): number {
  const r = annualRate / 1200;
  if (months <= 0) return 0;
  if (r === 0) return payment * months;
  return (payment * ((1 + r) ** months - 1)) / (r * (1 + r) ** months);
}

export function sipFV(monthly: number, annualRate: number, months: number): number {
  const r = annualRate / 1200;
  if (r === 0) return monthly * months;
  return monthly * (((1 + r) ** months - 1) / r) * (1 + r);
}

export const lumpFV = (P: number, annualRate: number, years: number) => P * (1 + annualRate / 100) ** years;
export const compound = (P: number, annualRate: number, years: number, perYear: number) => P * (1 + annualRate / 100 / perYear) ** (perYear * years);
export const simple = (P: number, annualRate: number, years: number) => (P * annualRate * years) / 100;

/** RD maturity with quarterly compounding, as used by most Indian banks. */
export function rdMaturity(monthly: number, annualRate: number, months: number): number {
  let total = 0;
  for (let k = 1; k <= months; k++) total += monthly * (1 + annualRate / 400) ** ((months - k + 1) / 3);
  return total;
}

export const cagr = (start: number, end: number, years: number) => (start > 0 && years > 0 && end >= 0 ? ((end / start) ** (1 / years) - 1) * 100 : NaN);
