import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "utf8");
  const bb = Buffer.from(b, "utf8");
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/**
 * Protects staging/preview deployments from anonymous visitors and search engines:
 * - Always adds X-Robots-Tag: noindex, nofollow on staging/preview.
 * - Requires HTTP Basic Auth (or x-staging-token) matching STAGING_ACCESS_PASSWORD
 *   for all pages and APIs (except /robots.txt which serves Disallow: /).
 * - Fails closed (503) if staging is active without STAGING_ACCESS_PASSWORD.
 */
export function proxy(req: NextRequest) {
  const isStaging =
    process.env.APP_ENV === "staging" ||
    process.env.VERCEL_ENV === "preview" ||
    process.env.CONTEXT === "deploy-preview";

  if (!isStaging) {
    return NextResponse.next();
  }

  if (req.nextUrl.pathname === "/robots.txt") {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  const secret = process.env.STAGING_ACCESS_PASSWORD;
  if (!secret) {
    return new NextResponse("Staging access password is not configured.", {
      status: 503,
      headers: {
        "Cache-Control": "no-store, private, max-age=0",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  const headerToken = req.headers.get("x-staging-token") ?? "";
  if (headerToken && safeEqual(headerToken, secret)) {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  const auth = req.headers.get("authorization") ?? "";
  if (auth.startsWith("Basic ")) {
    try {
      const decoded = Buffer.from(auth.slice(6).trim(), "base64").toString("utf8");
      const sep = decoded.indexOf(":");
      const pass = sep >= 0 ? decoded.slice(sep + 1) : "";
      if (pass && safeEqual(pass, secret)) {
        const res = NextResponse.next();
        res.headers.set("X-Robots-Tag", "noindex, nofollow");
        return res;
      }
    } catch {
      // Invalid base64 falls through to 401
    }
  }

  return new NextResponse("Authentication required for staging preview.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="NexCore Staging", charset="UTF-8"',
      "Cache-Control": "no-store, private, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
