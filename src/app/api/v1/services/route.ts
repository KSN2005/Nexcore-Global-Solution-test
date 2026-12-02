import { searchServices } from "@/server/repositories/service-repository";
import { ok, fail } from "@/lib/utils/api";
import { rateLimit, clientKey } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const rl = rateLimit(`services:${clientKey(req)}`, 120);
  if (!rl.ok) return fail("rate_limited", "Too many requests.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  const u = new URL(req.url);
  const q = u.searchParams.get("q") ?? "";
  const division = u.searchParams.get("division") ?? undefined;
  const popular = u.searchParams.get("popular") === "true";
  const rawLimit = Number(u.searchParams.get("limit") ?? 20);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(Math.trunc(rawLimit), 100)) : 20;
  try {
    return ok(await searchServices(q, { division, popular, limit }));
  } catch {
    return fail("unavailable", "The service catalogue isn't available right now.", 503);
  }
}
