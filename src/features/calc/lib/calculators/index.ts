import type { CalcDef, CalcMeta } from '../types';
import { finance } from './finance';
import { tax } from './tax';
import { business } from './business';

/** Service-cost estimators from the original bundle are not included: their fees were sample placeholders. Service prices live in /transparent-pricing. */
export const CALCULATORS: CalcDef[] = [...finance, ...tax, ...business];
export const getCalc = (slug: string) => CALCULATORS.find((c) => c.slug === slug);
export const toMeta = ({ slug, title, short, category, keywords, estimate, sample }: CalcDef): CalcMeta => ({ slug, title, short, category, keywords, estimate, sample });
