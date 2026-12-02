/**
 * Sliding-window limiter, per process. Good for a single instance; use a shared
 * store (Redis/Upstash) when running several instances.
 */
const hits = new Map<string, number[]>();
const MAX_KEYS = 1000;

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
  arr.push(now); hits.set(key, arr);
  return { ok: true, retryAfter: 0 };
}
export function resetRateLimits() { hits.clear(); }
export function clientKey(req: Request) {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip") || "local";
}
