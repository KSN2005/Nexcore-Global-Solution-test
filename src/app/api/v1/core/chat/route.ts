import { z } from "zod";
import { coreReply } from "@/server/services/core-service";
import { searchServices } from "@/server/repositories/service-repository";
import { getPricing } from "@/server/pricing/pricing-repository";
import { sharedRateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail, parseJsonBody } from "@/lib/utils/api";

export const runtime = "nodejs";
const Body = z.object({ message: z.string().trim().min(1).max(2000) });

export async function POST(req: Request) {
  const rl = await sharedRateLimit(`core:${clientKey(req)}`, 20);
  if (!rl.ok) return fail("rate_limited", "You're sending messages quickly. Wait a minute and try again.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  if (!req.headers.get("content-type")?.includes("application/json")) return fail("bad_request", "Send JSON.", 415);
  const raw = await parseJsonBody(req, 16_384);
  if (!raw.ok) {
    return raw.kind === "too_large"
      ? fail("payload_too_large", "The request body is too large.", 413)
      : fail("bad_request", "The request body is not valid JSON.", 400);
  }
  const parsed = Body.safeParse(raw.data);
  if (!parsed.success) return fail("validation", "Type a message first.", 422);
  try {
    return ok(await coreReply(parsed.data.message, (t) => searchServices(t, { limit: 8 }), await getPricing()));
  } catch {
    return fail("unavailable", "CORE can't reach the service catalogue right now.", 503);
  }
}
