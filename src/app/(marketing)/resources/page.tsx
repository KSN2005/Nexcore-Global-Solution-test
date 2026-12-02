import type { Metadata } from "next";
import { ComingNext } from "@/components/layout/ComingNext";
export const metadata: Metadata = { title: "Resources", robots: { index: false } };
export default function Page() {
  return <ComingNext phase="Coming soon" title="Knowledge centre" intro="Guides and compliance updates are being written. Each will cite its official source and show its author and the date it was last checked."
    items={["GST registration and returns", "Company incorporation and ROC filings", "Income tax and TDS", "Payroll, PF and ESIC", "International bookkeeping", "Document checklists"]} />;
}
