import type { Metadata } from "next";
import { InternationalPage } from "@/features/pricing/components/InternationalPage";
export const revalidate = 300;
export const metadata: Metadata = { title: "Bookkeeping for Canadian businesses", alternates: { canonical: "/canada-bookkeeping" } };
export default function Page() { return <InternationalPage slug="canada-bookkeeping" />; }
