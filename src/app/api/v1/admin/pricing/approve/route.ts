import { z } from "zod";
import { getAdminActor } from "@/server/auth/admin";
import { decideRevision } from "@/server/pricing/admin-service";
import { mongoAdminRepository } from "@/server/pricing/mongo-repositories";
import { isDatabaseConfigured } from "@/server/db/mongodb";
import { rateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail, parseJsonBody } from "@/lib/utils/api";

export const runtime = "nodejs";
const Body = z.object({ revisionId: z.string().regex(/^[a-f0-9]{24}$/), decision: z.enum(["approve", "reject"]) });

export async function POST(req: Request) {
  const rl = rateLimit(`admin:${clientKey(req)}`, 30);
  if (!rl.ok) return fail("rate_limited", "Too many requests.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  const actor = await getAdminActor(req);
  if (!actor) return fail("unauthorized", "Sign in as a pricing approver.", 401);
  if (!isDatabaseConfigured()) return fail("unavailable", "The database isn't connected.", 503);
  if (!req.headers.get("content-type")?.includes("application/json")) return fail("bad_request", "Send JSON.", 415);
  const raw = await parseJsonBody(req, 16_384);
  if (!raw.ok) {
    return raw.kind === "too_large"
      ? fail("payload_too_large", "The request body is too large.", 413)
      : fail("bad_request", "The request body is not valid JSON.", 400);
  }
  const p = Body.safeParse(raw.data);
  if (!p.success) return fail("validation", "Send { revisionId, decision }.", 422);
  try {
    const r = await decideRevision(p.data.revisionId, p.data.decision, actor, mongoAdminRepository);
    if (!r.ok) return fail(r.code, r.message, r.code === "forbidden" ? 403 : r.code === "not_found" ? 404 : 409);
    return ok(r.value);
  } catch (e) {
    console.error("admin.pricing.approve failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "Couldn't save the pricing decision right now.", 503);
  }
}
