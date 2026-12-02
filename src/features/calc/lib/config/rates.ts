/**
 * Central statutory rate store. Every block carries an effective date and source.
 * `verify: true` means a professional must re-confirm the block for the current FY before relying on it.
 * Update values here only; calculators read from this file.
 */
import type { Source } from '../types';

export interface Slab { upto: number | null; rate: number }
export interface SurchargeStep { above: number; rate: number }
export interface RegimeCfg {
  label: string;
  stdDeduction: number;
  slabs: Slab[];
  rebate: { incomeLimit: number; max: number; marginalRelief: boolean };
  surcharge: SurchargeStep[];
}

const ITD: Source = { label: 'Income Tax Department – Tax rates', url: 'https://www.incometax.gov.in/iec/foportal/help/individual-business-profession' };

export const INCOME_TAX = {
  fy: '2025-26',
  ay: '2026-27',
  effective: '2025-04-01',
  verify: true,
  source: [{ ...ITD, effective: 'FY 2025-26 (Finance Act 2025)' }] as Source[],
  cessRate: 4,
  newRegime: {
    label: 'New Regime (115BAC)',
    stdDeduction: 75000,
    slabs: [
      { upto: 400000, rate: 0 }, { upto: 800000, rate: 5 }, { upto: 1200000, rate: 10 },
      { upto: 1600000, rate: 15 }, { upto: 2000000, rate: 20 }, { upto: 2400000, rate: 25 }, { upto: null, rate: 30 },
    ],
    rebate: { incomeLimit: 1200000, max: 60000, marginalRelief: true },
    surcharge: [{ above: 5000000, rate: 10 }, { above: 10000000, rate: 15 }, { above: 20000000, rate: 25 }],
  } as RegimeCfg,
  oldRegime: {
    label: 'Old Regime',
    stdDeduction: 50000,
    slabs: [{ upto: 250000, rate: 0 }, { upto: 500000, rate: 5 }, { upto: 1000000, rate: 20 }, { upto: null, rate: 30 }],
    rebate: { incomeLimit: 500000, max: 12500, marginalRelief: false },
    surcharge: [{ above: 5000000, rate: 10 }, { above: 10000000, rate: 15 }, { above: 20000000, rate: 25 }, { above: 50000000, rate: 37 }],
  } as RegimeCfg,
  oldRegimeSlabsByAge: {
    below60: [{ upto: 250000, rate: 0 }, { upto: 500000, rate: 5 }, { upto: 1000000, rate: 20 }, { upto: null, rate: 30 }],
    senior: [{ upto: 300000, rate: 0 }, { upto: 500000, rate: 5 }, { upto: 1000000, rate: 20 }, { upto: null, rate: 30 }],
    superSenior: [{ upto: 500000, rate: 0 }, { upto: 1000000, rate: 20 }, { upto: null, rate: 30 }],
  } as Record<string, Slab[]>,
  deductionCaps: { s80C: 150000, s80CCD1B: 50000, s24bSelfOccupied: 200000 },
};

export const GST = {
  effective: '2025-09-22',
  verify: true,
  source: [{ label: 'GST Council / CBIC rate notifications', url: 'https://cbic-gst.gov.in/gst-goods-services-rates.html', effective: '22 Sep 2025 rate rationalisation' }] as Source[],
  rates: [0, 0.25, 3, 5, 18, 40],
  legacyRates: [12, 28],
  lateFee: {
    perDay: 50,
    perDayNil: 20,
    nilCap: 500,
    caps: [{ uptoTurnover: 15000000, cap: 2000 }, { uptoTurnover: 50000000, cap: 5000 }, { uptoTurnover: null, cap: 10000 }] as { uptoTurnover: number | null; cap: number }[],
    interestRate: 18,
    source: [{ label: 'CBIC Notification 19/2021-CT (GSTR-3B late fee caps); Sec 50 CGST Act (interest)', url: 'https://cbic-gst.gov.in/central-tax-notifications.html', effective: '2021-06-01' }] as Source[],
  },
};

export interface TdsSection { id: string; label: string; rate: number; threshold: number; aggThreshold?: number; thresholdNote: string; noPanRate?: number }
export const TDS = {
  effective: '2025-04-01',
  verify: true,
  noPanRate: 20,
  source: [{ label: 'Income-tax Act TDS rates – Finance Act 2025', url: 'https://incometaxindia.gov.in/Pages/tools/tds-calculator.aspx', effective: 'FY 2025-26' }] as Source[],
  sections: [
    { id: '194A', label: '194A – Bank interest (non-senior)', rate: 10, threshold: 50000, thresholdNote: '₹50,000 p.a. (non-senior bank interest)' },
    { id: '194C-ind', label: '194C – Contractor (Individual/HUF)', rate: 1, threshold: 30000, aggThreshold: 100000, thresholdNote: '₹30,000 single / ₹1,00,000 aggregate' },
    { id: '194C-oth', label: '194C – Contractor (Others)', rate: 2, threshold: 30000, aggThreshold: 100000, thresholdNote: '₹30,000 single / ₹1,00,000 aggregate' },
    { id: '194H', label: '194H – Commission / Brokerage', rate: 2, threshold: 20000, thresholdNote: '₹20,000 p.a.' },
    { id: '194I-pm', label: '194I(a) – Rent: Plant & Machinery', rate: 2, threshold: 50000, thresholdNote: '₹50,000 per month' },
    { id: '194I-lb', label: '194I(b) – Rent: Land / Building', rate: 10, threshold: 50000, thresholdNote: '₹50,000 per month' },
    { id: '194J-tech', label: '194J(a) – Fees for technical services', rate: 2, threshold: 50000, thresholdNote: '₹50,000 p.a.' },
    { id: '194J-prof', label: '194J(b) – Professional fees', rate: 10, threshold: 50000, thresholdNote: '₹50,000 p.a.' },
    { id: '194Q', label: '194Q – Purchase of goods', rate: 0.1, threshold: 5000000, thresholdNote: 'Above ₹50 lakh p.a.', noPanRate: 5 },
    { id: '194', label: '194 – Dividend', rate: 10, threshold: 10000, thresholdNote: '₹10,000 p.a.' },
  ] as TdsSection[],
};

export const DEPRECIATION = {
  source: [{ label: 'Income-tax Act sec. 32 (WDV); Companies Act 2013 Schedule II (SLM)', url: 'https://www.incometax.gov.in/iec/foportal/help/individual-business-profession', effective: 'Active statutory framework' }] as Source[],
};

export const HRA = { metroPct: 50, nonMetroPct: 40, rentExcessPct: 10, source: [{ label: 'Sec 10(13A) & Rule 2A, Income-tax Rules', effective: 'Old regime only' }] as Source[] };

export const ADVANCE_TAX = {
  threshold: 10000,
  schedule: [{ due: '15 June', cum: 15 }, { due: '15 September', cum: 45 }, { due: '15 December', cum: 75 }, { due: '15 March', cum: 100 }],
  presumptiveDue: '15 March',
  interestPerMonth: 1,
  source: [{ label: 'Sec 208–211, 234B, 234C Income-tax Act', effective: 'FY 2025-26' }] as Source[],
};

export const CAPITAL_GAINS = {
  effective: '2024-07-23',
  verify: true,
  source: [{ label: 'Finance (No. 2) Act 2024 – Sec 111A, 112, 112A', effective: 'Transfers on/after 23 Jul 2024' }] as Source[],
  assets: {
    equity: { label: 'Listed equity / equity MF', ltcgMonths: 12, stcgRate: 20 as number | null, ltcgRate: 12.5, exemption: 125000 },
    property: { label: 'Land / building', ltcgMonths: 24, stcgRate: null, ltcgRate: 12.5, exemption: 0 },
    unlisted: { label: 'Unlisted shares', ltcgMonths: 24, stcgRate: null, ltcgRate: 12.5, exemption: 0 },
    gold: { label: 'Gold / other assets', ltcgMonths: 24, stcgRate: null, ltcgRate: 12.5, exemption: 0 },
    debtmf: { label: 'Debt MF (bought after 1 Apr 2023)', ltcgMonths: Infinity, stcgRate: null, ltcgRate: 0, exemption: 0 },
  } as Record<string, { label: string; ltcgMonths: number; stcgRate: number | null; ltcgRate: number; exemption: number }>,
};

export const PAYROLL = {
  effective: '2025-04-01',
  verify: true,
  source: [
    { label: 'EPF & MP Act 1952 – EPFO contribution rates', url: 'https://www.epfindia.gov.in' },
    { label: 'ESIC contribution rates', url: 'https://www.esic.gov.in' },
  ] as Source[],
  pf: { employee: 12, employerEpf: 3.67, eps: 8.33, edli: 0.5, admin: 0.5, wageCeiling: 15000 },
  esi: { employee: 0.75, employer: 3.25, wageLimit: 21000 },
  gratuityPct: 4.81,
  defaultProfessionalTaxMonthly: 200,
};

export const LOAN_PRESETS: Record<string, { label: string; rate: number; years: number; amount: number }> = {
  home: { label: 'Home Loan', rate: 8.5, years: 20, amount: 5000000 },
  personal: { label: 'Personal Loan', rate: 12, years: 5, amount: 500000 },
  car: { label: 'Car Loan', rate: 9.5, years: 7, amount: 800000 },
  business: { label: 'Business Loan', rate: 14, years: 5, amount: 2000000 },
};
