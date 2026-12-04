import type { Metadata } from "next";
import { InternationalPage } from "@/features/pricing/components/InternationalPage";
export const revalidate = 300;
export const metadata: Metadata = { title: "International bookkeeping", alternates: { canonical: "/international-bookkeeping" } };
export default function Page() { return <InternationalPage slug="international-bookkeeping" />; }
