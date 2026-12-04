import crypto from "node:crypto";
import mongoose, { type Model } from "mongoose";
import { DIVISIONS, allServices } from "@/config/catalogue";
import { FEES } from "@/config/pricing/fees";
import { INTERNATIONAL_PACKAGES } from "@/config/pricing/international";
import { PRICED_SERVICES } from "@/config/pricing/services";
import { PROFESSIONAL_RULES, TAX } from "@/config/pricing/settings";
import { PORTALS } from "@/config/pricing/sources";
import { AuditLog } from "@/server/models/AuditLog";
import { Lead } from "@/server/models/Lead";
import { MigrationRecord } from "@/server/models/Migration";
import {
  GovernmentFeeSchedule,
  GovernmentPortal,
  InternationalPackageModel,
  PricedServiceModel,
  PricingSettings,
  ProfessionalFeeRule,
} from "@/server/models/Pricing";
import { RateLimitBucket } from "@/server/models/RateLimit";
import { Service, ServiceCategory } from "@/server/models/Service";

export const MIGRATION_VERSION = "2026-12-catalogue-pricing-v1";

export type BootstrapRole = "required" | "optional";

/** Intentionally retired slugs that must never be recreated or required for builds. */
export const RETIRED_SLUGS = new Set(["virtual-cfo", "refund-policy"]);

export interface BootstrapCollectionSpec {
  name: string;
  role: BootstrapRole;
  idField: "slug" | "key";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: Model<any>;
  hasPublishedFlag?: boolean;
  records: Record<string, unknown>[];
}

export interface CollectionInspection {
  name: string;
  role: BootstrapRole;
  idField: "slug" | "key";
  expectedApproved: number;
  existingTotal: number;
  existingMatching: number;
  missingIds: string[];
  customIds: string[];
  unpublishedOrArchivedMatching: number;
}

export interface BootstrapPlan {
  ready: boolean;
  requiredMissing: number;
  optionalMissing: number;
  totalMissing: number;
  collections: CollectionInspection[];
}

export interface BootstrapApplyResult {
  before: BootstrapPlan;
  insertedByCollection: Record<string, number>;
  totalInserted: number;
  preservedExisting: number;
}

/** Redacts credentials inside MongoDB connection error strings if present. */
export function redactDbError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return raw.replace(/(mongodb(?:\+srv)?:\/\/)[^@\s]+@/gi, "$1[REDACTED]@");
}

export function isStagingOrProdEnv(envMap: Record<string, string | undefined> = process.env): boolean {
  const appEnv = envMap.APP_ENV || "development";
  return (
    appEnv === "staging" ||
    appEnv === "production" ||
    envMap.VERCEL_ENV === "preview" ||
    envMap.CONTEXT === "deploy-preview"
  );
}

export function getApprovedBootstrapSpecs(): BootstrapCollectionSpec[] {
  const active = <T extends Record<string, unknown>>(rows: T[], idField: "slug" | "key") =>
    rows.filter((r) => !RETIRED_SLUGS.has(String(r[idField])));

  return [
    {
      name: "servicecategories",
      role: "required",
      idField: "slug",
      model: ServiceCategory,
      hasPublishedFlag: true,
      records: active(
        DIVISIONS.map((d, i) => ({
          slug: d.slug,
          name: d.name,
          short: d.short,
          summary: d.summary,
          order: i,
          published: true,
        })),
        "slug",
      ),
    },
    {
      name: "services",
      role: "required",
      idField: "slug",
      model: Service,
      hasPublishedFlag: true,
      records: active(
        allServices().map((s) => ({
          slug: s.slug,
          division: s.division,
          name: s.name,
          summary: s.summary,
          documents: s.documents,
          documentsAreDefault: s.documentsAreDefault,
          process: s.process,
          faqs: s.faqs,
          popular: s.popular,
          regulated: s.regulated,
          keywords: s.keywords ?? [],
          order: s.order,
          pricingMode: "quote",
          published: true,
        })),
        "slug",
      ),
    },
    {
      name: "governmentfeeschedules",
      role: "required",
      idField: "key",
      model: GovernmentFeeSchedule,
      records: active(
        FEES.map((f) => ({ ...f, archivedAt: null })),
        "key",
      ),
    },
    {
      name: "professionalfeerules",
      role: "required",
      idField: "key",
      model: ProfessionalFeeRule,
      records: active(
        PROFESSIONAL_RULES.map((r) => ({ ...r })),
        "key",
      ),
    },
    {
      name: "pricingsettings",
      role: "required",
      idField: "key",
      model: PricingSettings,
      records: [{ key: "default", ...TAX }],
    },
    {
      name: "pricedservices",
      role: "required",
      idField: "slug",
      model: PricedServiceModel,
      hasPublishedFlag: true,
      // Explicitly never treat repository seed prices as human-approved (`priceApproved: false`).
      records: active(
        PRICED_SERVICES.map((s) => ({ ...s, published: true, priceApproved: false, archivedAt: null })),
        "slug",
      ),
    },
    {
      name: "internationalpackages",
      role: "required",
      idField: "key",
      model: InternationalPackageModel,
      records: active(
        INTERNATIONAL_PACKAGES.map((p) => ({ ...p, priceApproved: false })),
        "key",
      ),
    },
    {
      name: "governmentportals",
      role: "optional",
      idField: "key",
      model: GovernmentPortal,
      records: active(
        PORTALS.map((p) => ({ ...p })),
        "key",
      ),
    },
  ];
}

export async function connectBootstrapDb(envMap: Record<string, string | undefined> = process.env): Promise<void> {
  const uri = envMap.MONGODB_URI?.trim();
  if (!uri || !/^mongodb(\+srv)?:\/\/.+/.test(uri)) {
    throw new Error("MONGODB_URI is missing or does not start with mongodb:// or mongodb+srv://.");
  }
  const dbName = envMap.MONGODB_DB?.trim() || "nexcore";
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(uri, {
    dbName,
    bufferCommands: false,
    serverSelectionTimeoutMS: 5000,
    autoCreate: false,
    autoIndex: false,
  });
}

/**
 * Pure read-only readiness inspection of build-required and optional collections.
 * Intentionally retired/unpublished/archived records and missing optional portal
 * documents never block readiness (`ready`).
 */
export async function inspectDatabaseReadiness(
  specs: BootstrapCollectionSpec[] = getApprovedBootstrapSpecs(),
): Promise<BootstrapPlan> {
  const collections: CollectionInspection[] = [];
  for (const spec of specs) {
    const docs = await spec.model.collection
      .find({}, { projection: { [spec.idField]: 1, published: 1, archivedAt: 1 } })
      .toArray();

    const existingById = new Map<string, { published?: boolean; archived?: boolean }>();
    for (const d of docs) {
      const idVal = d[spec.idField];
      if (typeof idVal === "string" && idVal) {
        existingById.set(idVal, {
          published: typeof d.published === "boolean" ? d.published : undefined,
          archived: d.archivedAt !== null && d.archivedAt !== undefined,
        });
      }
    }

    const expectedIds = new Set(spec.records.map((r) => String(r[spec.idField])));
    const missingIds: string[] = [];
    let existingMatching = 0;
    let unpublishedOrArchivedMatching = 0;

    for (const id of expectedIds) {
      const hit = existingById.get(id);
      if (!hit) {
        missingIds.push(id);
      } else {
        existingMatching += 1;
        if ((spec.hasPublishedFlag && hit.published === false) || hit.archived) {
          unpublishedOrArchivedMatching += 1;
        }
      }
    }

    const customIds = [...existingById.keys()].filter((id) => !expectedIds.has(id));
    collections.push({
      name: spec.name,
      role: spec.role,
      idField: spec.idField,
      expectedApproved: expectedIds.size,
      existingTotal: existingById.size,
      existingMatching,
      missingIds,
      customIds,
      unpublishedOrArchivedMatching,
    });
  }

  const requiredMissing = collections
    .filter((c) => c.role === "required")
    .reduce((sum, c) => sum + c.missingIds.length, 0);
  const optionalMissing = collections
    .filter((c) => c.role === "optional")
    .reduce((sum, c) => sum + c.missingIds.length, 0);

  return {
    ready: requiredMissing === 0,
    requiredMissing,
    optionalMissing,
    totalMissing: requiredMissing + optionalMissing,
    collections,
  };
}

/**
 * Inserts only missing approved records using `$setOnInsert` (`upsert: true`).
 * Existing documents (matching slugs, custom slugs, modified fields, retired/archived
 * records, or `published: false`) are never overwritten, deleted, or republished.
 */
export async function applyMissingApprovedRecords(
  specs: BootstrapCollectionSpec[] = getApprovedBootstrapSpecs(),
): Promise<BootstrapApplyResult> {
  const before = await inspectDatabaseReadiness(specs);
  const insertedByCollection: Record<string, number> = {};
  let totalInserted = 0;
  let preservedExisting = 0;

  for (let i = 0; i < specs.length; i += 1) {
    const spec = specs[i];
    const status = before.collections[i];
    preservedExisting += status.existingTotal;

    if (status.missingIds.length === 0) {
      insertedByCollection[spec.name] = 0;
      continue;
    }

    const missingSet = new Set(status.missingIds);
    let inserted = 0;
    for (const rec of spec.records) {
      const id = String(rec[spec.idField]);
      if (!missingSet.has(id) || RETIRED_SLUGS.has(id)) continue;
      const res = await spec.model.updateOne(
        { [spec.idField]: id },
        { $setOnInsert: rec },
        { upsert: true },
      );
      if (res.upsertedCount > 0) inserted += 1;
    }
    insertedByCollection[spec.name] = inserted;
    totalInserted += inserted;
  }

  // Build schema indexes cleanly when connected to MongoDB (skipped for fake in-memory unit-test models).
  const idxOps = specs
    .filter((s) => typeof s.model.createIndexes === "function")
    .map((s) => s.model.createIndexes().catch(() => {}));
  if (mongoose.connection.readyState === 1) {
    idxOps.push(
      Lead.createIndexes().catch(() => {}),
      AuditLog.createIndexes().catch(() => {}),
      RateLimitBucket.createIndexes().catch(() => {}),
      MigrationRecord.createIndexes().catch(() => {}),
    );
  }
  await Promise.all(idxOps);

  if (mongoose.connection.readyState === 1) {
    const checksum = computeApprovedDatasetChecksum(specs);
    await MigrationRecord.updateOne(
      { version: MIGRATION_VERSION },
      {
        $set: {
          version: MIGRATION_VERSION,
          name: "initial-catalogue-and-pricing",
          datasetChecksum: checksum,
          status: "applied",
          insertedByCollection,
          totalInserted,
          preservedExisting,
          appliedAt: new Date(),
        },
      },
      { upsert: true },
    ).catch(() => {});
  }

  return { before, insertedByCollection, totalInserted, preservedExisting };
}

export function computeApprovedDatasetChecksum(
  specs: BootstrapCollectionSpec[] = getApprovedBootstrapSpecs(),
): string {
  const normalized = specs.map((s) => ({
    name: s.name,
    ids: s.records.map((r) => String(r[s.idField])).sort(),
    count: s.records.length,
  }));
  return crypto.createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}

export interface ParityCollectionReport {
  name: string;
  role: BootstrapRole;
  expectedCount: number;
  dbTotalCount: number;
  matchedCount: number;
  missingIds: string[];
  modifiedOrUnpublishedIds: string[];
  customIds: string[];
  exactFieldParityCount: number;
}

export interface ParityReport {
  ok: boolean;
  datasetChecksum: string;
  perDivisionCounts: { division: string; expected: number; dbPublished: number }[];
  collections: ParityCollectionReport[];
}

/**
 * Verifies live MongoDB collections against canonical approved seed data, checking
 * counts, division-to-service totals, exact IDs, and core field-level parity.
 */
export async function verifyDatabaseParity(
  specs: BootstrapCollectionSpec[] = getApprovedBootstrapSpecs(),
): Promise<ParityReport> {
  const collections: ParityCollectionReport[] = [];

  for (const spec of specs) {
    const docs = await spec.model.collection.find({}).toArray();
    const byId = new Map<string, Record<string, unknown>>();
    for (const d of docs) {
      const idVal = d[spec.idField];
      if (typeof idVal === "string" && idVal) byId.set(idVal, d as Record<string, unknown>);
    }

    const missingIds: string[] = [];
    const modifiedOrUnpublishedIds: string[] = [];
    let exactFieldParityCount = 0;

    for (const rec of spec.records) {
      const id = String(rec[spec.idField]);
      const dbDoc = byId.get(id);
      if (!dbDoc) {
        missingIds.push(id);
        continue;
      }
      if (spec.hasPublishedFlag && dbDoc.published === false) {
        modifiedOrUnpublishedIds.push(id);
        continue;
      }
      if ("archivedAt" in rec && dbDoc.archivedAt != null) {
        modifiedOrUnpublishedIds.push(id);
        continue;
      }
      // Check key canonical fields match seed values cleanly when untouched by admins.
      const keysToCheck = Object.keys(rec).filter((k) => !["priceApproved", "published", "archivedAt"].includes(k));
      const matches = keysToCheck.every((k) => JSON.stringify(rec[k] ?? null) === JSON.stringify(dbDoc[k] ?? null));
      if (matches) exactFieldParityCount += 1;
      else modifiedOrUnpublishedIds.push(id);
    }

    const expectedIds = new Set(spec.records.map((r) => String(r[spec.idField])));
    const customIds = [...byId.keys()].filter((id) => !expectedIds.has(id));
    collections.push({
      name: spec.name,
      role: spec.role,
      expectedCount: spec.records.length,
      dbTotalCount: byId.size,
      matchedCount: spec.records.length - missingIds.length,
      missingIds,
      modifiedOrUnpublishedIds,
      customIds,
      exactFieldParityCount,
    });
  }

  const svcDocs = await Service.collection.find({ published: true }).project({ division: 1 }).toArray();
  const perDivisionCounts = DIVISIONS.map((d) => ({
    division: d.slug,
    expected: d.services.length,
    dbPublished: svcDocs.filter((s) => s.division === d.slug).length,
  }));

  const requiredMissing = collections
    .filter((c) => c.role === "required")
    .some((c) => c.missingIds.length > 0);

  return {
    ok: !requiredMissing,
    datasetChecksum: computeApprovedDatasetChecksum(specs),
    perDivisionCounts,
    collections,
  };
}
