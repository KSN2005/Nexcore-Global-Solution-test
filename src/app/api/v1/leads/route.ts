import { createLead } from "@/server/services/lead-service";
import { mongoLeadRepository } from "@/server/repositories/lead-repository";
import { isDatabaseConfigured } from "@/server/db/mongodb";
import { rateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail, parseJsonBody } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const ip = clientKey(req);
  const rl = rateLimit(`lead:${ip}`, 5);
  if (!rl.ok) return fail("rate_limited", "Too many attempts. Please wait a minute and try again.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  if (!req.headers.get("content-type")?.includes("application/json")) return fail("bad_request", "Send JSON.", 415);
  const parsedBody = await parseJsonBody(req, 32_768);
  if (!parsedBody.ok) {
    return parsedBody.kind === "too_large"
      ? fail("payload_too_large", "The request body is too large.", 413)
      : fail("bad_request", "The request body is not valid JSON.", 400);
  }
  const body = parsedBody.data;

  // Never pretend an enquiry was saved when there is nowhere to save it.
  if (!isDatabaseConfigured()) {
    return fail("unavailable", "Enquiries can't be received right now because the database isn't connected.", 503);
  }
  try {
    const r = await createLead(body, { ip, userAgent: req.headers.get("user-agent") ?? "" }, mongoLeadRepository);
    if (!r.ok && r.kind === "spam") return fail("rejected", "Submission rejected.", 400);
    if (!r.ok) return fail("validation", "Please check the highlighted fields.", 422, r.fields);
    return ok({ reference: r.reference, message: r.message }, 201);
  } catch (e) {
    console.error("lead.create failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "Your enquiry was not saved because of a server problem.", 503);
  }
}
