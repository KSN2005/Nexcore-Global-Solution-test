import { z } from "zod";
import { calculate } from "@/features/pricing/lib/engine";
import { sanitizePublicCalculation } from "@/features/pricing/lib/approval";
import { inputsSchema } from "@/server/pricing/quote-service";
import { getPricing } from "@/server/pricing/pricing-repository";
import { rateLimit, clientKey } from "@/lib/security/rate-limit";
import { ok, fail, parseJsonBody } from "@/lib/utils/api";

export const runtime = "nodejs";
const Body = z.object({ serviceSlug: z.string().regex(/^[a-z0-9-]{2,80}$/), inputs: inputsSchema.default({}) });

async function run(serviceSlug: string, inputs: Record<string, string | number | boolean>) {
  try {
    const p = await getPricing();
    const s = p.services.find((x) => x.slug === serviceSlug);
    if (!s) return fail("not_found", "No such service.", 404);
    const breakdown = calculate(s, inputs, p.data);
    const sanitized = sanitizePublicCalculation(s, breakdown, p.data);
    return ok({
      ...sanitized,
      dataSource: p.source,
      note: sanitized.approved
        ? "Every figure above matches verified official sources and approved schedules."
        : "Contact for pricing. Exact fees are issued only after verification and explicit approval.",
    });
  } catch (e) {
    console.error("pricing.calculate failed", e instanceof Error ? e.message : e);
    return fail("unavailable", "Pricing data isn't available right now.", 503);
  }
}

/** GET for anonymous calculations only (no personal data in the URL). */
export async function GET(req: Request) {
  const rl = rateLimit(`calc:${clientKey(req)}`, 120);
  if (!rl.ok) return fail("rate_limited", "Too many requests.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  const u = new URL(req.url);
  const inputs: Record<string, string | number | boolean> = {};
  for (const [k, v] of u.searchParams) if (k !== "service") inputs[k] = v === "true" ? true : v === "false" ? false : v !== "" && !Number.isNaN(Number(v)) ? Number(v) : v;
  const parsed = Body.safeParse({ serviceSlug: u.searchParams.get("service") ?? "", inputs });
  if (!parsed.success) return fail("validation", "Pass ?service=<slug> and valid fields.", 422);
  return run(parsed.data.serviceSlug, parsed.data.inputs);
}

export async function POST(req: Request) {
  const rl = rateLimit(`calc:${clientKey(req)}`, 120);
  if (!rl.ok) return fail("rate_limited", "Too many requests.", 429, undefined, { "Retry-After": String(rl.retryAfter) });
  if (!req.headers.get("content-type")?.includes("application/json")) return fail("bad_request", "Send JSON.", 415);
  const raw = await parseJsonBody(req, 16_384);
  if (!raw.ok) {
    return raw.kind === "too_large"
      ? fail("payload_too_large", "The request body is too large.", 413)
      : fail("bad_request", "The request body is not valid JSON.", 400);
  }
  const parsed = Body.safeParse(raw.data);
  if (!parsed.success) return fail("validation", "Send { serviceSlug, inputs }.", 422);
  return run(parsed.data.serviceSlug, parsed.data.inputs);
}
