/**
 * Read-only database parity verification script (`npm run db:verify`).
 * Compares live MongoDB collections with canonical website catalogue and pricing data.
 */
import "./load-local-env-boot";
import mongoose from "mongoose";
import { connectBootstrapDb, redactDbError, verifyDatabaseParity } from "../../src/server/db/bootstrap";

async function main() {
  try {
    await connectBootstrapDb();
    const report = await verifyDatabaseParity();
    console.log(`Dataset checksum (SHA-256): ${report.datasetChecksum}`);
    console.log("Collections parity:");
    for (const c of report.collections) {
      console.log(
        `  [${c.role}] ${c.name}: matched=${c.matchedCount}/${c.expectedCount}` +
          ` | exactParity=${c.exactFieldParityCount}` +
          ` | dbTotal=${c.dbTotalCount}` +
          ` | missing=${c.missingIds.length}` +
          (c.modifiedOrUnpublishedIds.length ? ` | modifiedOrUnpublished=${c.modifiedOrUnpublishedIds.length}` : "") +
          (c.customIds.length ? ` | custom=${c.customIds.length}` : ""),
      );
    }
    console.log("Division service counts (expected vs DB published):");
    for (const d of report.perDivisionCounts) {
      console.log(`  ${d.division}: ${d.dbPublished}/${d.expected}`);
    }
    if (!report.ok) {
      console.error("\ndb:verify FAILED: one or more required collections are missing records.");
      process.exitCode = 1;
      return;
    }
    console.log("\ndb:verify PASSED: all required collections are present in MongoDB.");
  } catch (err) {
    console.error(`db:verify failed (${redactDbError(err)}).`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
  }
}

main();
