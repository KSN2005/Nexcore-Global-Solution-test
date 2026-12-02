import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Scope confirmation, fee transparency, professional coordination, and pre-publication migration status for NexCore Global Solution Private Limited.",
  alternates: { canonical: "/terms" },
  robots: { index: false },
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro="General engagement principles published by NEXCORE GLOBAL SOLUTION PRIVATE LIMITED."
      pendingTitle="The full approved Terms of Service / Terms of Use document from the company's legal review has not yet been supplied in this repository."
      pendingItems={[
        "Effective date and formal acceptance terms",
        "Limitation of liability, indemnity, and warranty clauses",
        "Client payment schedule, deliverables sign-off, and termination clauses",
        "Governing law and dispute resolution jurisdiction",
      ]}
      verifiedSections={[
        {
          heading: "Itemised proposals and scope",
          body: "Before engagement work begins, clients receive an itemised proposal listing professional fees, government/statutory fees, and taxes separately. No engagement begins without explicit go-ahead.",
        },
        {
          heading: "Regulated professional coordination",
          body: "Work that legally requires a Chartered Accountant (CA), Company Secretary (CS), or advocate is flagged in advance and coordinated through an authorised practitioner.",
        },
        {
          heading: "Calculators and CORE demo mode",
          body: "Public calculators and CORE answers provide indicative estimates based on stated statutory periods and sources; confirm figures with a qualified professional before statutory filing.",
        },
      ]}
    />
  );
}
