/**
 * Scheduled government-fee source check. Run daily (cron, a hosted scheduler or a CI
 * job): `npm run pricing:verify`. Writes PricingVerification flags for a human to
 * review. It never edits or publishes a fee.
 */
import mongoose from "mongoose";
import { verifySources } from "../../src/server/pricing/verification";
import { GovernmentFeeSchedule, PricingVerification } from "../../src/server/models/Pricing";

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required");
  await mongoose.connect(uri, { dbName: process.env.MONGODB_DB ?? "nexcore" });
  const fees = await GovernmentFeeSchedule.find({ archivedAt: null }).lean();
  const flags = await verifySources(fees as never, async (url) => {
    const r = await fetch(url, { headers: { "user-agent": "NexCore fee verification (+https://www.nexcoreglobalsolution.com)" }, signal: AbortSignal.timeout(20_000) });
    return { ok: r.ok, status: r.status, text: await r.text() };
  });
  for (const f of flags) {
    await PricingVerification.create({ ...f, reviewStatus: f.result === "unchanged" ? "dismissed" : "open" });
    if (f.contentHash && f.result === "unchanged") await GovernmentFeeSchedule.updateOne({ key: f.feeKey, contentHash: { $exists: false } }, { contentHash: f.contentHash });
  }
  const open = flags.filter((f) => f.result !== "unchanged");
  console.log(`Checked ${flags.length} sources; ${open.length} need a human: ` + open.map((f) => `${f.feeKey}=${f.result}`).join(", "));
  await mongoose.disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
