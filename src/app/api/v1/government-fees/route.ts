import { getPricing } from "@/server/pricing/pricing-repository";
import { effectiveStatus } from "@/features/pricing/lib/engine";
import { rateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail } from "@/lib/utils/api";

export const runtime = "nodejs";
export async function GET(req: Request) {
  const rl = rateLimit(`fees:${clientKey(req)}`, 120);
  if (!rl.ok) return fail("rate_limited", "Too many requests.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  const status = new URL(req.url).searchParams.get("status");
  try {
    const p = await getPricing();
    const now = new Date();
    const fees = Object.values(p.data.fees).map((f) => ({ ...f, effectiveStatus: effectiveStatus(f, now).status }))
      .filter((f) => !status || f.effectiveStatus === status);
    return ok({ dataSource: p.source, fees });
  } catch (e) {
    console.error("government-fees failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "Pricing data isn't available right now.", 503);
  }
}
