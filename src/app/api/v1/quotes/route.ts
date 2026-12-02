import { createQuote } from "@/server/pricing/quote-service";
import { mongoQuoteRepository } from "@/server/pricing/mongo-repositories";
import { getPricing } from "@/server/pricing/pricing-repository";
import { isDatabaseConfigured } from "@/server/db/mongodb";
import { rateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail, parseJsonBody } from "@/lib/utils/api";

export const runtime = "nodejs";

/** Creates a quotation. The price is recalculated here; any total in the request is ignored. */
export async function POST(req: Request) {
  const rl = rateLimit(`quote:${clientKey(req)}`, 5);
  if (!rl.ok) return fail("rate_limited", "Too many attempts. Please wait a minute.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  if (!req.headers.get("content-type")?.includes("application/json")) return fail("bad_request", "Send JSON.", 415);
  const parsedBody = await parseJsonBody(req, 32_768);
  if (!parsedBody.ok) {
    return parsedBody.kind === "too_large"
      ? fail("payload_too_large", "The request body is too large.", 413)
      : fail("bad_request", "The request body is not valid JSON.", 400);
  }
  const body = parsedBody.data;
  if (!isDatabaseConfigured()) return fail("unavailable", "Quotations can't be saved right now because the database isn't connected.", 503);
  try {
    const r = await createQuote(body, await getPricing(), mongoQuoteRepository);
    if (!r.ok && r.kind === "not_found") return fail("not_found", "No such service.", 404);
    if (!r.ok) return fail("validation", "Please check the highlighted fields.", 422, r.fields);
    return ok({ reference: r.quote.reference, status: r.quote.status, approval: r.quote.approval, lines: r.quote.lines, totals: r.quote.totals, warnings: r.quote.warnings, assumptions: r.quote.assumptions }, 201);
  } catch (e) {
    console.error("quote.create failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "The quotation was not saved because of a server problem.", 503);
  }
}
