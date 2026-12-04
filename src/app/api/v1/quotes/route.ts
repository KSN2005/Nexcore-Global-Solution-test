import { createQuote } from "@/server/pricing/quote-service";
import { mongoQuoteRepository } from "@/server/pricing/mongo-repositories";
import { getPricing } from "@/server/pricing/pricing-repository";
import { isDatabaseConfigured } from "@/server/db/mongodb";
import { env } from "@/config/env";
import { verifyBotToken } from "@/server/security/bot-verify";
import { sharedRateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail, parseJsonBody } from "@/lib/utils/api";

export const runtime = "nodejs";

/**
 * Quote submission endpoint. Disabled by default while no active public Quote
 * form exists in the UI; enquiries go through POST /api/v1/leads with Turnstile.
 */
export async function POST(req: Request) {
  if (!env.ENABLE_PUBLIC_QUOTES) {
    return fail(
      "endpoint_disabled",
      "Online quote submission is disabled. Please submit your enquiry through /contact.",
      404,
    );
  }
  const ip = clientKey(req);
  const rl = await sharedRateLimit(`quote:${ip}`, 5);
  if (!rl.ok) return fail("rate_limited", "Too many attempts. Please wait a minute.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  if (!req.headers.get("content-type")?.includes("application/json")) return fail("bad_request", "Send JSON.", 415);
  const parsedBody = await parseJsonBody(req, 32_768);
  if (!parsedBody.ok) {
    return parsedBody.kind === "too_large"
      ? fail("payload_too_large", "The request body is too large.", 413)
      : fail("bad_request", "The request body is not valid JSON.", 400);
  }
  const body = parsedBody.data as Record<string, unknown>;
  const token = typeof body?.turnstileToken === "string" ? body.turnstileToken : undefined;
  const bot = await verifyBotToken(token, ip);
  if (!bot.ok) {
    const status = bot.code === "bot_token_missing" || bot.code === "bot_token_invalid" ? 403 : 503;
    return fail(bot.code, bot.message, status);
  }
  if (!isDatabaseConfigured()) return fail("unavailable", "Quotations can't be saved right now because the database isn't connected.", 503);
  try {
    const r = await createQuote(body, await getPricing({ allowFallback: false }), mongoQuoteRepository);
    if (!r.ok && r.kind === "not_found") return fail("not_found", "No such service.", 404);
    if (!r.ok && r.kind === "conflict") return fail("conflict", "Duplicate request key used for different quotation details.", 409);
    if (!r.ok) return fail("validation", "Please check the highlighted fields.", 422, r.fields);
    return ok(
      {
        reference: r.quote.reference,
        status: r.quote.status,
        approval: r.quote.approval,
        lines: r.quote.lines,
        totals: r.quote.totals,
        warnings: r.quote.warnings,
        assumptions: r.quote.assumptions,
        ...(r.deduplicated ? { deduplicated: true } : {}),
      },
      r.deduplicated ? 200 : 201,
    );
  } catch (e) {
    console.error("quote.create failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "The quotation was not saved because of a server problem.", 503);
  }
}
