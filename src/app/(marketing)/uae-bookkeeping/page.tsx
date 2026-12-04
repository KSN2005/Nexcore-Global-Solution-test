import type { Metadata } from "next";
import { InternationalPage } from "@/features/pricing/components/InternationalPage";
export const revalidate = 300;
export const metadata: Metadata = { title: "Bookkeeping for UAE businesses", alternates: { canonical: "/uae-bookkeeping" } };
export default function Page() { return <InternationalPage slug="uae-bookkeeping" />; }
