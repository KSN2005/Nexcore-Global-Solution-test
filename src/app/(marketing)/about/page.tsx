import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { COMPANY, LOGO } from "@/config/site";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "About NexCore", description: "NEXCORE GLOBAL SOLUTION PRIVATE LIMITED: company details, offices and directors.", alternates: { canonical: "/about" } };

export default function AboutPage() {
  const facts: [string, string][] = [["Legal name", COMPANY.legalName], ["Corporate identity number (CIN)", COMPANY.cin], ["GSTIN", COMPANY.gstin],
    ["Directors", COMPANY.directors.join(" and ")], ["Registered office", COMPANY.registeredOffice], ["Corporate office", COMPANY.corporateOffice]];
  return (
    <>
    <div className="page-hero surface-grid surface-grid-fade border-b border-dline">
    <div className="container-x section-hero-y">
      <div className="grid items-center gap-10 lg:gap-12 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <h1 className="text-4xl font-extrabold leading-[1.12] sm:text-5xl">Finance, technology, branding and intelligence, from one team.</h1>
          <p className="mt-5 text-lg leading-relaxed text-ivory/80">NexCore Global Solution handles the operational backbone of a business: accounting and tax compliance, software and websites, and brand identity.</p>
          <p className="mt-3 text-base leading-relaxed text-sage-pale">Indian businesses work with us across all divisions, while overseas CPA firms and businesses use our offshore accounting team.</p>
        </div>
        <Image src={LOGO.stackedOnIvory} alt="NexCore Global Solution Private Limited" width={420} height={420} className="mx-auto w-full max-w-xs rounded-[var(--radius-lg)] bg-ivory p-6" />
      </div>
    </div>
    </div>
    <div className="container-x section-y">
      <dl className="grid gap-8 md:grid-cols-2">
        {facts.map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="num mt-1 font-semibold">{v}</dd></div>)}
      </dl>
      <Button asChild size="lg" className="mt-10"><Link href="/contact">Contact us</Link></Button>
    </div>
    </>
  );
}
