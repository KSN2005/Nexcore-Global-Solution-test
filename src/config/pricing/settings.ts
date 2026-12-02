/** Pricing settings (seed). Administrators change these in the database; nothing here is final. */
import type { ProfessionalFeeRule, TaxSettings } from "@/features/pricing/lib/types";

export const PROFESSIONAL_RULES: ProfessionalFeeRule[] = [
  { key: "in-standard", label: "Standard professional fee", amount: 200_000,
    scope: [
      "One defined service for one entity, period or application",
      "Checking your documents and preparing the filing",
      "Filing on the official portal and paying the government fee from the amount you approve",
      "Sharing the acknowledgement, challan and certificate with you",
    ] },
];

export const TAX: TaxSettings = {
  professionalFeeGstRate: 18,
  governmentFeeTreatment: "review",
  thirdPartyTreatment: "review",
};

export const PRICING_DISCLAIMER =
  "NexCore Global Solution Private Limited is an independent professional service provider. It is not a government authority and is not affiliated with any government department or portal. Government fees are set by the relevant authority and are passed on at actuals.";
