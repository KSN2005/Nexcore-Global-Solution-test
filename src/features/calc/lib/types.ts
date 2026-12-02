export type Fmt = 'inr' | 'pct' | 'num' | 'months' | 'years' | 'text' | 'ratio' | `cur:${string}`;
export type Values = Record<string, number | string | boolean>;
export interface Option { value: string; label: string }

export interface Field {
  key: string;
  label: string;
  type: 'number' | 'select' | 'toggle';
  default: number | string | boolean;
  min?: number;
  max?: number;
  step?: number;
  slider?: [number, number];
  unit?: string;
  prefix?: string;
  help?: string;
  options?: Option[];
  allowNegative?: boolean;
  optional?: boolean;
  showIf?: (v: Values) => boolean;
  applies?: (value: string) => Values;
}

export interface Line { label: string; value: number | string; fmt?: Fmt; strong?: boolean }
export interface ChartSpec { type: 'donut' | 'bar' | 'line'; title?: string; data: { label: string; value: number }[]; fmt?: Fmt }
export interface TableSpec { title?: string; columns: string[]; rows: (string | number)[][]; fmts?: (Fmt | undefined)[] }

export interface CalcResult {
  primary: Line[];
  breakdown?: Line[];
  chart?: ChartSpec;
  table?: TableSpec;
  notes?: string[];
  warning?: string;
}

export type Category = 'finance' | 'tax' | 'business' | 'pricing';

export interface Source { label: string; url?: string; effective?: string }
export interface TaxInfo { period: string; reviewed: string; unsupported?: string }

export interface CalcMeta {
  slug: string;
  title: string;
  short: string;
  category: Category;
  keywords: string[];
  estimate?: boolean;
  sample?: boolean;
}

export interface CalcDef extends CalcMeta {
  fields?: Field[];
  compute?: (v: Values) => CalcResult;
  custom?: 'currency' | 'invoice';
  sources?: Source[];
  taxInfo?: TaxInfo;
}

export const CATEGORIES: { id: Category; label: string; blurb: string }[] = [
  { id: 'finance', label: 'Finance & Banking', blurb: 'Fixed deposits and maturity returns' },
  { id: 'tax', label: 'Tax & Compliance', blurb: 'GST, income tax, TDS, depreciation and late fee' },
  { id: 'business', label: 'Business & Payroll', blurb: 'Break-even volume and salary in-hand' },
];
