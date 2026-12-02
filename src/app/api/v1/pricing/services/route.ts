import { getPricing } from "@/server/pricing/pricing-repository";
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
    return ok({ dataSource: p.source, services: p.services.filter((s) => !category || s.category === category) });
  } catch (e) {
    console.error("pricing.services failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "Pricing data isn't available right now.", 503);
  }
}
