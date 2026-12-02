import { getPricing } from "@/server/pricing/pricing-repository";
import { rateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail } from "@/lib/utils/api";

export const runtime = "nodejs";
export async function GET(req: Request) {
  const rl = rateLimit(`intl:${clientKey(req)}`, 120);
  if (!rl.ok) return fail("rate_limited", "Too many requests.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  const region = new URL(req.url).searchParams.get("region");
  try {
    const p = await getPricing();
    return ok({ dataSource: p.source, packages: p.international.filter((x) => !region || x.region === region) });
  } catch (e) {
    console.error("international-packages failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "Pricing data isn't available right now.", 503);
  }
}
