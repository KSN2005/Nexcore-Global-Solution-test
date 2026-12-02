import { getAdminActor } from "@/server/auth/admin";
import { proposeChange } from "@/server/pricing/admin-service";
import { mongoAdminRepository } from "@/server/pricing/mongo-repositories";
import { isDatabaseConfigured } from "@/server/db/mongodb";
import { rateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail, parseJsonBody } from "@/lib/utils/api";

export const runtime = "nodejs";
/** Proposes a pricing change. It is not live until a second administrator approves it. */
export async function POST(req: Request) {
  const rl = rateLimit(`admin:${clientKey(req)}`, 30);
  if (!rl.ok) return fail("rate_limited", "Too many requests.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  const actor = await getAdminActor(req);
  if (!actor) return fail("unauthorized", "Sign in as a pricing administrator.", 401);
  if (!isDatabaseConfigured()) return fail("unavailable", "The database isn't connected.", 503);
  if (!req.headers.get("content-type")?.includes("application/json")) return fail("bad_request", "Send JSON.", 415);
  const raw = await parseJsonBody(req, 32_768);
  if (!raw.ok) {
    return raw.kind === "too_large"
      ? fail("payload_too_large", "The request body is too large.", 413)
      : fail("bad_request", "The request body is not valid JSON.", 400);
  }
  try {
    const r = await proposeChange(raw.data, actor, mongoAdminRepository);
    if (!r.ok) return fail(r.code, r.message, r.code === "forbidden" ? 403 : r.code === "not_found" ? 404 : r.code === "conflict" ? 409 : 422, r.fields);
    return ok(r.value, 201);
  } catch (e) {
    console.error("admin.pricing.update failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "Couldn't propose the pricing change right now.", 503);
  }
}
