/**
 * Safe database setup command for staging/production.
 * - Default (no flags / --dry-run): read-only preview of missing approved records.
 * - Explicit `--apply`: inserts ONLY missing approved records via `$setOnInsert`.
 * Never overwrites, deletes, or republishes existing records, and never runs automatically during build.
 */
import "./load-local-env-boot";
import mongoose from "mongoose";
import {
  applyMissingApprovedRecords,
  connectBootstrapDb,
  inspectDatabaseReadiness,
  redactDbError,
} from "../../src/server/db/bootstrap";

function printPreview(plan: Awaited<ReturnType<typeof inspectDatabaseReadiness>>) {
  console.log("db:setup preview (read-only; existing, custom, and retired/unpublished records will NOT be changed):");
  for (const c of plan.collections) {
    const sample = c.missingIds.slice(0, 5).join(", ") + (c.missingIds.length > 5 ? `, +${c.missingIds.length - 5} more` : "");
    console.log(
      `  [${c.role}] ${c.name}: toInsert=${c.missingIds.length}` +
        ` | preservedExisting=${c.existingTotal}` +
        (c.customIds.length ? ` (custom=${c.customIds.length})` : "") +
        (c.unpublishedOrArchivedMatching ? ` (retired/unpublishedPreserved=${c.unpublishedOrArchivedMatching})` : "") +
        (sample ? ` | missing=[${sample}]` : ""),
    );
  }
}

async function main() {
  const apply = process.argv.includes("--apply") && !process.argv.includes("--dry-run");

  try {
    await connectBootstrapDb();
    if (!apply) {
      const plan = await inspectDatabaseReadiness();
      printPreview(plan);
      if (plan.totalMissing === 0) {
        console.log("\nPreview complete: 0 missing approved records. No changes needed.");
      } else {
        console.log(
          `\nPreview complete: ${plan.requiredMissing} required + ${plan.optionalMissing} optional missing record(s) would be inserted.`,
        );
        console.log("Run `npm run db:setup:apply` to insert missing records without modifying existing ones.");
      }
      return;
    }

    const result = await applyMissingApprovedRecords();
    printPreview(result.before);
    console.log(`\nApplied missing-only setup: inserted=${result.totalInserted}, preservedExisting=${result.preservedExisting}.`);
    for (const [name, count] of Object.entries(result.insertedByCollection)) {
      console.log(`  applied ${name}: +${count} inserted`);
    }
  } catch (err) {
    console.error(`db:setup failed (${redactDbError(err)}).`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

main();
