/** Preview bundle: the site's pricing UI and CORE pricing answers, with the seed data. */
import { enhancePricing } from "../../src/features/pricing/lib/pricing-ui";
import { pricingAnswer, breakdownRows } from "../../src/features/pricing/lib/assistant";
import { PRICED_SERVICES } from "../../src/config/pricing/services";
import { INTERNATIONAL_PACKAGES } from "../../src/config/pricing/international";
import { SEED_ENGINE_DATA } from "../../src/features/pricing/lib/catalog";
const d = { services: PRICED_SERVICES, data: SEED_ENGINE_DATA };
export function enhance(root: HTMLElement, openCore: (q: string) => void) {
  return enhancePricing(root, d, { openCore, contactHref: () => "#contact" });
}
export function answer(msg: string) {
  const a = pricingAnswer(msg, { ...d, international: INTERNATIONAL_PACKAGES });
  return a ? { ...a, rows: a.breakdown ? breakdownRows(a.breakdown) : [] } : null;
}
