import type { Metadata } from "next";
import { InternationalPage } from "@/features/pricing/components/InternationalPage";
export const revalidate = 300;
export const metadata: Metadata = { title: "Dubai VAT accounting support", alternates: { canonical: "/dubai-vat-accounting" } };
export default function Page() { return <InternationalPage slug="dubai-vat-accounting" />; }
