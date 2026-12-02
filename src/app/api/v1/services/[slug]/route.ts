import { getService } from "@/server/repositories/service-repository";
import { ok, fail } from "@/lib/utils/api";
import { rateLimit, clientKey } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const rl = rateLimit(`service:${clientKey(req)}`, 120);
  if (!rl.ok) return fail("rate_limited", "Too many requests.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return fail("not_found", "Service not found.", 404);
  try {
    const s = await getService(slug);
    return s ? ok(s) : fail("not_found", "Service not found.", 404);
  } catch {
    return fail("unavailable", "The service catalogue isn't available right now.", 503);
  }
}
