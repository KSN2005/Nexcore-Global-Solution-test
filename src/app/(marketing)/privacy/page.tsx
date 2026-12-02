import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Data collection, document handling, security controls, and pre-publication migration status for NexCore Global Solution Private Limited.",
  alternates: { canonical: "/privacy" },
  robots: { index: false },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="How NEXCORE GLOBAL SOLUTION PRIVATE LIMITED handles enquiry details, engagement checklists, and client records."
      pendingTitle="The full approved Privacy Policy wording from the company's legal review has not yet been supplied in this repository."
      pendingItems={[
        "Effective date / last updated date",
        "Statutory data-retention schedule and deletion timelines",
        "Grievance officer designation and formal DPDP Act request procedure",
        "Full cookie, log, and third-party processor disclosures",
      ]}
      verifiedSections={[
        {
          heading: "Enquiry consent and limited use",
          body: "Enquiry forms request only your name, business email or phone, topic, and message so NEXCORE GLOBAL SOLUTION PRIVATE LIMITED may respond to your enquiry by email or phone.",
        },
        {
          heading: "Documents and client data",
          body: "We request only documents required for your checklist, keep records strictly for authorised engagements, and never sell client data.",
        },
        {
          heading: "Security controls and financial tools",
          body: "CORE never collects OTPs, PINs, or bank passwords. Public financial calculators compute client-side without requiring login, phone numbers, or PAN details, and entered financial figures are excluded from analytics and URLs.",
        },
      ]}
    />
  );
}
