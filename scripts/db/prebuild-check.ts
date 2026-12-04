/**
 * Read-only pre-build check for staging and production builds.
 * Distinguishes build-required collections from optional reference records and
 * never fails or recreates intentionally retired/archived records.
 * Never mutates the database, substitutes sample prices, or prints credentials.
 */
import "./load-local-env-boot";
import mongoose from "mongoose";
import {
  connectBootstrapDb,
  inspectDatabaseReadiness,
  isStagingOrProdEnv,
  redactDbError,
} from "../../src/server/db/bootstrap";

async function main() {
  const requireDb = process.argv.includes("--require-db") || isStagingOrProdEnv();
  const mode = process.env.APP_ENV || "development";

  if (!requireDb) {
    console.log(`db:check skipped in ${mode} (pass --require-db or set APP_ENV=staging|production to enforce).`);
    return;
  }

  try {
    await connectBootstrapDb();
    const plan = await inspectDatabaseReadiness();

    for (const c of plan.collections) {
      const customNote = c.customIds.length ? `, custom=${c.customIds.length}` : "";
      const retiredNote = c.unpublishedOrArchivedMatching ? `, retired/unpublished=${c.unpublishedOrArchivedMatching}` : "";
      const missingSample = c.missingIds.slice(0, 5).join(", ") + (c.missingIds.length > 5 ? `, +${c.missingIds.length - 5} more` : "");
      const status =
        c.missingIds.length === 0
          ? "OK"
          : c.role === "optional"
            ? `OPTIONAL_MISSING(${c.missingIds.length}: non-blocking)`
            : `MISSING(${c.missingIds.length}: ${missingSample})`;
      console.log(`  [db:check:${c.role}] ${c.name}: existing=${c.existingMatching}/${c.expectedApproved}${customNote}${retiredNote} -> ${status}`);
    }

    if (!plan.ready) {
      console.error(
        `\nBLOCKED: ${plan.requiredMissing} required database record(s) are missing for APP_ENV=${mode}.\n` +
          `Preview changes with: npm run db:setup\n` +
          `Insert only missing approved records with: npm run db:setup:apply`,
      );
      process.exitCode = 1;
      return;
    }

    const optNote = plan.optionalMissing ? ` (${plan.optionalMissing} optional portal record(s) absent; build proceeds)` : "";
    console.log(`db:check passed (${mode}): all build-required collections are present${optNote}.`);
  } catch (err) {
    console.error(`BLOCKED: Pre-build database check failed (${redactDbError(err)}).`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

main();
