import { getPricing } from "@/server/pricing/pricing-repository";
import { calculate } from "@/features/pricing/lib/engine";
import { CONTACT_FOR_PRICING, isServicePriceApproved } from "@/features/pricing/lib/approval";
import { rateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail } from "@/lib/utils/api";

export const runtime = "nodejs";
export async function GET(req: Request) {
  const rl = rateLimit(`psvc:${clientKey(req)}`, 120);
  if (!rl.ok) return fail("rate_limited", "Too many requests.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  const u = new URL(req.url);
  const category = u.searchParams.get("category");
  try {
    const p = await getPricing();
    const services = p.services
      .filter((s) => !category || s.category === category)
      .map((s) => {
        const verdict = isServicePriceApproved(s, calculate(s, {}, p.data), p.data);
        return {
          ...s,
          priceApproved: verdict.approved,
          displayPrice: verdict.approved ? null : CONTACT_FOR_PRICING,
          thirdParty: verdict.approved
            ? s.thirdParty
            : (s.thirdParty ?? []).map((t) => ({ ...t, amount: null })),
        };
      });
    return ok({ dataSource: p.source, services });
  } catch (e) {
    console.error("pricing.services failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "Pricing data isn't available right now.", 503);
  }
}
