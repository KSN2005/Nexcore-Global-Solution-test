import "server-only";
import { randomUUID } from "node:crypto";
import { env } from "@/config/env";
import { connectDB, isDatabaseConfigured } from "@/server/db/mongodb";
import { RateLimitBucket } from "@/server/models/RateLimit";

export type QuotaKind = "llm" | "tts";

export type QuotaReservation =
  | { ok: true; kind: QuotaKind; key: string; reserved: number; limit: number }
  | { ok: false; kind: QuotaKind; reason: "unavailable" | "exhausted" };

export interface SharedBudgetStore {
  tryReserve(key: string, amount: number, limit: number, now: Date): Promise<boolean>;
  settle(key: string, delta: number): Promise<void>;
}

const KEY_PREFIX: Record<QuotaKind, string> = {
  llm: "llm-budget",
  tts: "tts-budget",
};

function dayKey(kind: QuotaKind, now = new Date()) {
  return `${KEY_PREFIX[kind]}:${now.toISOString().slice(0, 10)}`;
}

const mongoBudgetStore: SharedBudgetStore = {
  async tryReserve(key, amount, limit, now) {
    await connectDB();
    const resetAt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
    const expiresAt = new Date(resetAt.getTime() + 86_400_000);
    const grantId = randomUUID();

    const runUpdate = () =>
      RateLimitBucket.collection.findOneAndUpdate(
        { key },
        [
          {
            $set: {
              key,
              resetAt: { $ifNull: ["$resetAt", resetAt] },
              expiresAt: { $ifNull: ["$expiresAt", expiresAt] },
              count: {
                $cond: [
                  { $lte: [{ $add: [{ $ifNull: ["$count", 0] }, amount] }, limit] },
                  { $add: [{ $ifNull: ["$count", 0] }, amount] },
                  { $ifNull: ["$count", 0] },
                ],
              },
              lastGrantId: {
                $cond: [
                  { $lte: [{ $add: [{ $ifNull: ["$count", 0] }, amount] }, limit] },
                  grantId,
                  { $ifNull: ["$lastGrantId", null] },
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
    return doc?.lastGrantId === grantId;
  },

  async settle(key, delta) {
    if (delta === 0) return;
    await connectDB();
    await RateLimitBucket.collection.updateOne(
      { key },
      [
        {
          $set: {
            count: {
              $max: [0, { $add: [{ $ifNull: ["$count", 0] }, delta] }],
            },
          },
        },
      ],
    );
  },
};

/**
 * Atomically reserves daily shared capacity (Anthropic tokens or Azure speech characters)
 * before making any paid provider call. Fails closed ("unavailable") whenever the shared
 * database store is unconfigured or unreachable so paid calls never proceed unchecked.
 */
export async function reservePaidQuota(
  kind: QuotaKind,
  amount: number,
  deps?: { limit?: number; now?: Date; store?: SharedBudgetStore },
): Promise<QuotaReservation> {
  const limit =
    deps?.limit ??
    (kind === "llm" ? env.CORE_DAILY_LLM_BUDGET_TOKENS : env.CORE_DAILY_TTS_BUDGET_CHARS);
  if (!deps?.store && !isDatabaseConfigured()) {
    return { ok: false, kind, reason: "unavailable" };
  }
  const reserve = Math.max(0, Math.ceil(amount));
  if (reserve <= 0 || limit <= 0 || reserve > limit) {
    return { ok: false, kind, reason: "exhausted" };
  }
  const now = deps?.now ?? new Date();
  const key = dayKey(kind, now);
  const store = deps?.store ?? mongoBudgetStore;
  try {
    const granted = await store.tryReserve(key, reserve, limit, now);
    if (!granted) {
      return { ok: false, kind, reason: "exhausted" };
    }
    return { ok: true, kind, key, reserved: reserve, limit };
  } catch (e) {
    console.warn("quota.shared_unavailable", {
      kind,
      error: e instanceof Error ? e.message : "unknown",
    });
    return { ok: false, kind, reason: "unavailable" };
  }
}

/** Reconciles an earlier atomic reservation with actual usage (or releases on failure). */
export async function settlePaidQuota(
  reservation: Extract<QuotaReservation, { ok: true }>,
  actualUsed: number,
  deps?: { store?: SharedBudgetStore },
): Promise<void> {
  if (!deps?.store && !isDatabaseConfigured()) return;
  const actual = Math.max(0, Math.round(actualUsed));
  const delta = actual - reservation.reserved;
  if (delta === 0) return;
  try {
    await (deps?.store ?? mongoBudgetStore).settle(reservation.key, delta);
  } catch (e) {
    console.warn("quota.settle_failed", {
      kind: reservation.kind,
      error: e instanceof Error ? e.message : "unknown",
    });
  }
}
