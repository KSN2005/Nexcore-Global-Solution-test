import { NextResponse } from "next/server";
import type { ZodError } from "zod";

export type ApiError = { error: { code: string; message: string; fields?: Record<string, string> } };

export function ok<T>(data: T, status = 200) { return NextResponse.json({ data }, { status }); }
export function fail(code: string, message: string, status: number, fields?: Record<string, string>, headers?: HeadersInit) {
  return NextResponse.json({ error: { code, message, ...(fields ? { fields } : {}) } } satisfies ApiError, { status, headers });
}
export function zodFields(e: ZodError) {
  const out: Record<string, string> = {};
  for (const i of e.issues) { const k = String(i.path[0] ?? "form"); out[k] ??= i.message; }
  return out;
}

export type JsonBodyResult =
  | { ok: true; data: unknown }
  | { ok: false; kind: "too_large" | "invalid_json" };

export async function parseJsonBody(req: Request, maxBytes = 32_768): Promise<JsonBodyResult> {
  const len = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(len) && len > maxBytes) return { ok: false, kind: "too_large" };
  let text: string;
  try { text = await req.text(); } catch { return { ok: false, kind: "invalid_json" }; }
  if (Buffer.byteLength(text, "utf8") > maxBytes) return { ok: false, kind: "too_large" };
  try { return { ok: true, data: JSON.parse(text) }; } catch { return { ok: false, kind: "invalid_json" }; }
}

export function safeJsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
