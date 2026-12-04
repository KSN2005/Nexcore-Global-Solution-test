import { createLead, type LeadRepository } from "@/server/services/lead-service";
import { mongoLeadRepository } from "@/server/repositories/lead-repository";
import { isDatabaseConfigured } from "@/server/db/mongodb";
import { notifyLeadCreated } from "@/server/notifications/lead-notify";
import { verifyBotToken } from "@/server/security/bot-verify";
import { sharedRateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail, parseJsonBody } from "@/lib/utils/api";

export const runtime = "nodejs";

export interface LeadsRouteDeps {
  rateLimitFn?: typeof sharedRateLimit;
  verifyBotFn?: typeof verifyBotToken;
  dbConfigured?: () => boolean;
  repo?: LeadRepository;
  notifyFn?: typeof notifyLeadCreated;
}

export async function handleLeadsPost(req: Request, deps?: LeadsRouteDeps) {
  const ip = clientKey(req);
  const rl = await (deps?.rateLimitFn ?? sharedRateLimit)(`lead:${ip}`, 5);
  if (!rl.ok) return fail("rate_limited", "Too many attempts. Please wait a minute and try again.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  if (!req.headers.get("content-type")?.includes("application/json")) return fail("bad_request", "Send JSON.", 415);
  const parsedBody = await parseJsonBody(req, 32_768);
  if (!parsedBody.ok) {
    return parsedBody.kind === "too_large"
      ? fail("payload_too_large", "The request body is too large.", 413)
      : fail("bad_request", "The request body is not valid JSON.", 400);
  }
  const body = parsedBody.data as Record<string, unknown>;
  const token = typeof body?.turnstileToken === "string" ? body.turnstileToken : undefined;
  const bot = await (deps?.verifyBotFn ?? verifyBotToken)(token, ip);
  if (!bot.ok) {
    const status = bot.code === "bot_token_missing" || bot.code === "bot_token_invalid" ? 403 : 503;
    return fail(bot.code, bot.message, status);
  }

  // Never pretend an enquiry was saved when there is nowhere to save it.
  if (!(deps?.dbConfigured ?? isDatabaseConfigured)()) {
    return fail("unavailable", "Enquiries can't be received right now because the database isn't connected.", 503);
  }
  const repo = deps?.repo ?? mongoLeadRepository;
  const notify = deps?.notifyFn ?? notifyLeadCreated;
  try {
    const r = await createLead(body, { ip, userAgent: req.headers.get("user-agent") ?? "" }, repo);
    if (!r.ok && r.kind === "spam") return fail("rejected", "Submission rejected.", 400);
    if (!r.ok && r.kind === "conflict") return fail("conflict", "Duplicate request key used for different enquiry details.", 409);
    if (!r.ok) return fail("validation", "Please check the highlighted fields.", 422, r.fields);

    if (!r.deduplicated) {
      const n = await notify(r.lead);
      if (n.status !== "sent") {
        console.error("lead.notify", { reference: r.reference, status: n.status, recipient: n.recipient, reason: n.error });
      }
      await repo.audit({
        action: n.status === "sent" ? "lead.notify_sent" : `lead.notify_${n.status}`,
        entity: "lead",
        entityId: r.id,
        data: { reference: r.reference, status: n.status, ...(n.status !== "sent" ? { error: n.error } : {}) },
      }).catch((e) => { console.error("lead.notify_audit_failed", e instanceof Error ? e.message : e); });
    }

    return ok({ reference: r.reference, message: r.message, ...(r.deduplicated ? { deduplicated: true } : {}) }, r.deduplicated ? 200 : 201);
  } catch (e) {
    console.error("lead.create failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "Your enquiry was not saved because of a server problem.", 503);
  }
}

export async function POST(req: Request) {
  return handleLeadsPost(req);
}
