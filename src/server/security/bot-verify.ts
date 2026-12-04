import "server-only";
import { env, isTurnstileRequired } from "@/config/env";

export type BotVerifyResult =
  | { ok: true; skipped?: boolean }
  | {
      ok: false;
      code:
        | "bot_protection_misconfigured"
        | "bot_token_missing"
        | "bot_token_invalid"
        | "bot_verify_unavailable";
      message: string;
    };

/**
 * Verifies a Cloudflare Turnstile response token server-side before accepting
 * public submissions. In staging and production (and whenever either key is set),
 * requires BOTH NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY and fails
 * closed before any database write or notification if verification cannot succeed.
 */
export async function verifyBotToken(
  token: string | undefined,
  remoteIp: string,
  deps?: {
    siteKey?: string;
    secret?: string;
    requireTurnstile?: boolean;
    fetchImpl?: typeof fetch;
  },
): Promise<BotVerifyResult> {
  const siteKey = deps && "siteKey" in deps ? deps.siteKey : env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const secret = deps && "secret" in deps ? deps.secret : env.TURNSTILE_SECRET_KEY;
  const requireTurnstile =
    deps && "requireTurnstile" in deps ? Boolean(deps.requireTurnstile) : isTurnstileRequired();

  const hasSiteKey = Boolean(siteKey?.trim());
  const hasSecret = Boolean(secret?.trim());

  if (hasSiteKey !== hasSecret) {
    return {
      ok: false,
      code: "bot_protection_misconfigured",
      message:
        "Online submissions are temporarily paused while security verification is being configured. Please contact our team by phone or email.",
    };
  }

  if (!hasSiteKey && !hasSecret) {
    if (requireTurnstile) {
      return {
        ok: false,
        code: "bot_protection_misconfigured",
        message:
          "Online submissions require security verification and are temporarily unavailable. Please contact our team by phone or email.",
      };
    }
    return { ok: true, skipped: true };
  }

  const clean = token?.trim();
  if (!clean) {
    return {
      ok: false,
      code: "bot_token_missing",
      message: "Please complete the verification check and try again.",
    };
  }

  const f = deps?.fetchImpl ?? fetch;
  try {
    const body = new URLSearchParams({ secret: secret!.trim(), response: clean });
    if (remoteIp && remoteIp !== "local") body.set("remoteip", remoteIp);

    const res = await f("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return {
        ok: false,
        code: "bot_verify_unavailable",
        message: "Verification service is temporarily unavailable. Please try again shortly.",
      };
    }
    const json = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!json.success) {
      const codes = json["error-codes"] ?? [];
      const expiredOrReused = codes.includes("timeout-or-duplicate");
      return {
        ok: false,
        code: "bot_token_invalid",
        message: expiredOrReused
          ? "Security verification expired or was already used. Please complete the check again."
          : "Verification check did not pass. Please refresh the check and submit again.",
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      code: "bot_verify_unavailable",
      message: "Verification service could not be reached. Please try again shortly.",
    };
  }
}
