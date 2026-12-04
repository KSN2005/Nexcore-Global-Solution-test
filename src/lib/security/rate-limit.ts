/**
 * Rate limiters:
 * - `rateLimit`: synchronous in-memory limiter (unit tests & single-instance outage fallback).
 * - `sharedRateLimit`: atomic shared MongoDB-backed limiter for multi-instance deployments,
 *   failing over safely to local limits when MongoDB is unavailable.
 */
import { connectDB, isDatabaseConfigured } from "@/server/db/mongodb";
import { RateLimitBucket } from "@/server/models/RateLimit";

const hits = new Map<string, number[]>();
const MAX_KEYS = 1000;
let lastFallbackWarnAt = 0;

function prune(now: number, windowMs: number) {
  for (const [k, times] of hits) {
    const fresh = times.filter((t) => now - t < windowMs);
    if (fresh.length) hits.set(k, fresh);
    else hits.delete(k);
  }
}

export function rateLimit(key: string, limit: number, windowMs = 60_000): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  if (hits.size > MAX_KEYS) prune(now, windowMs);
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    hits.set(key, arr);
    return { ok: false, retryAfter: Math.ceil((windowMs - (now - arr[0])) / 1000) };
  }
  arr.push(now);
  hits.set(key, arr);
  return { ok: true, retryAfter: 0 };
}

export interface SharedRateStore {
  increment(key: string, windowMs: number, nowMs: number): Promise<{ count: number; resetAt: Date }>;
}

const mongoSharedStore: SharedRateStore = {
  async increment(key, windowMs, nowMs) {
    await connectDB();
    const nowDate = new Date(nowMs);
    const nextReset = new Date(nowMs + windowMs);
    const nextExpiry = new Date(nowMs + windowMs + 60_000);
    const runUpdate = () =>
      RateLimitBucket.collection.findOneAndUpdate(
        { key },
        [
          {
            $set: {
              key,
              count: {
                $cond: [
                  { $lte: [{ $ifNull: ["$resetAt", new Date(0)] }, nowDate] },
                  1,
                  { $add: [{ $ifNull: ["$count", 0] }, 1] },
                ],
              },
              resetAt: {
                $cond: [
                  { $lte: [{ $ifNull: ["$resetAt", new Date(0)] }, nowDate] },
                  nextReset,
                  "$resetAt",
                ],
              },
              expiresAt: {
                $cond: [
                  { $lte: [{ $ifNull: ["$resetAt", new Date(0)] }, nowDate] },
                  nextExpiry,
                  "$expiresAt",
                ],
              },
            },
          },
        ],
        { upsert: true, returnDocument: "after" },
      );

    let doc: Record<string, unknown> | null = null;
    try {
      doc = (await runUpdate()) as Record<string, unknown> | null;
    } catch (e) {
      if ((e as { code?: number })?.code === 11000) {
        doc = (await runUpdate()) as Record<string, unknown> | null;
      } else {
        throw e;
      }
    }
    return {
      count: Number(doc?.count ?? 1),
      resetAt: doc?.resetAt instanceof Date ? doc.resetAt : nextReset,
    };
  },
};

export async function sharedRateLimit(
  key: string,
  limit: number,
  windowMs = 60_000,
  deps?: { store?: SharedRateStore; fallback?: (k: string, l: number, w: number) => { ok: boolean; retryAfter: number } },
): Promise<{ ok: boolean; retryAfter: number; mode: "shared" | "local-fallback" }> {
  const store = deps?.store;
  const fallback = deps?.fallback ?? rateLimit;
  if (!store && !isDatabaseConfigured()) {
    return { ...fallback(key, limit, windowMs), mode: "local-fallback" };
  }
  try {
    const nowMs = Date.now();
    const { count, resetAt } = await (store ?? mongoSharedStore).increment(key, windowMs, nowMs);
    if (count > limit) {
      const retryAfter = Math.max(1, Math.ceil((resetAt.getTime() - nowMs) / 1000));
      return { ok: false, retryAfter, mode: "shared" };
    }
    return { ok: true, retryAfter: 0, mode: "shared" };
  } catch (e) {
    const now = Date.now();
    if (now - lastFallbackWarnAt > 60_000) {
      lastFallbackWarnAt = now;
      console.warn("rate_limit.shared_unavailable", e instanceof Error ? e.message : "unknown");
    }
    return { ...fallback(key, limit, windowMs), mode: "local-fallback" };
  }
}

export function resetRateLimits() {
  hits.clear();
}

export function clientKey(req: Request) {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip") || "local";
}
