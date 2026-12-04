import type { InternationalPackage } from "@/config/pricing/international";
import type { EngineData } from "./engine";
import type { Breakdown, PricedService, ProfessionalFeeRule, TaxSettings } from "./types";

export const CONTACT_FOR_PRICING = "Contact for pricing";

export type ApprovalBlockReason =
  | "settings_unapproved"
  | "service_unapproved"
  | "professional_fee_unapproved"
  | "custom_quote"
  | "incomplete"
  | "unverified_fees";

export type PackageApprovalBlockReason =
  | "settings_unapproved"
  | "package_unapproved"
  | "billing_unit_missing"
  | "included_transactions_missing";

/** Tax/engagement rules require explicit reviewer metadata, never repository defaults. */
export function isTaxApproved(tax?: TaxSettings | null): boolean {
  return Boolean(tax?.reviewedBy?.trim() && tax?.reviewedOn?.trim());
}

/** Professional fee rules require explicit human approval metadata. */
export function isProfessionalRuleApproved(rule?: ProfessionalFeeRule | null): boolean {
  return Boolean(rule?.approvedBy?.trim() && rule?.approvedAt?.trim());
}

/**
 * Separates service publication from human price approval.
 * Repository defaults are never treated as human approval, and incomplete or
 * unverified calculations are never presented as final totals.
 */
export function isServicePriceApproved(
  service: PricedService,
  breakdown: Breakdown,
  data: EngineData,
): { approved: true; reason: null } | { approved: false; reason: ApprovalBlockReason } {
  if (!isTaxApproved(data.tax)) {
    return { approved: false, reason: "settings_unapproved" };
  }
  if (!service.priceApproved && !service.approvedBy?.trim()) {
    return { approved: false, reason: "service_unapproved" };
  }
  if (service.pricing === "custom_quote" || service.pricing === "package" || breakdown.totals.professional === null) {
    return { approved: false, reason: "custom_quote" };
  }
  if (service.pricing === "standard" || service.pricing === "third_party") {
    const proRule = data.professional[service.professionalFeeKey ?? "in-standard"];
    if (!isProfessionalRuleApproved(proRule)) {
      return { approved: false, reason: "professional_fee_unapproved" };
    }
  }
  if (
    breakdown.totals.government === null ||
    breakdown.totals.thirdPartyUnpriced > 0 ||
    breakdown.totals.completeTotal === null
  ) {
    return { approved: false, reason: "incomplete" };
  }
  if (breakdown.status !== "verified") {
    return { approved: false, reason: "unverified_fees" };
  }
  return { approved: true, reason: null };
}

/**
 * International packages require explicit human approval plus complete billing details
 * (`billingUnit` and `includedTransactions`) and approved tax settings.
 */
export function isPackagePriceApproved(
  pkg: InternationalPackage,
  tax?: TaxSettings | null,
): { approved: true; reason: null } | { approved: false; reason: PackageApprovalBlockReason } {
  if (tax !== undefined && !isTaxApproved(tax)) {
    return { approved: false, reason: "settings_unapproved" };
  }
  if (!pkg.priceApproved && !pkg.approvedBy?.trim()) {
    return { approved: false, reason: "package_unapproved" };
  }
  if (!pkg.billingUnit || !pkg.billingUnit.trim()) {
    return { approved: false, reason: "billing_unit_missing" };
  }
  if (typeof pkg.includedTransactions !== "number" || pkg.includedTransactions < 0) {
    return { approved: false, reason: "included_transactions_missing" };
  }
  return { approved: true, reason: null };
}

/** Sanitizes a calculated breakdown for public API responses so unapproved or incomplete totals never leak. */
export function sanitizePublicCalculation(service: PricedService, breakdown: Breakdown, data: EngineData) {
  const verdict = isServicePriceApproved(service, breakdown, data);
  if (verdict.approved) {
    return {
      approved: true as const,
      priceStatus: "approved" as const,
      displayPrice: null,
      approvalReason: null,
      ...breakdown,
    };
  }
  return {
    approved: false as const,
    priceStatus: "contact_for_pricing" as const,
    displayPrice: CONTACT_FOR_PRICING,
    approvalReason: verdict.reason,
    service: breakdown.service,
    currency: breakdown.currency,
    status: breakdown.status,
    lines: breakdown.lines.map((l) => ({
      ...l,
      amount: l.kind === "government" && l.status === "verified" ? l.amount : null,
      detail: l.kind === "government" && l.status === "verified" ? l.detail : undefined,
    })),
    totals: {
      government: null,
      governmentKnown: null,
      professional: null,
      thirdParty: null,
      thirdPartyUnpriced: breakdown.totals.thirdPartyUnpriced,
      tax: null,
      total: null,
      completeTotal: null,
    },
    assumptions: breakdown.assumptions,
    warnings: breakdown.warnings,
    missing: breakdown.missing,
  };
}
