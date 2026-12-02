import Link from "next/link";
import { Award, Lock, ShieldCheck } from "lucide-react";
import { Section } from "./Section";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { COMPANY } from "@/config/site";

/* 5. Trust Section — Pale Sage (#DCE0C9) */
const TRUST_PILLARS = [
  {
    icon: Lock,
    title: "Security controls",
    desc: "Role-scoped access, strict transport security and Content Security Policy headers. CORE never collects OTPs, PINs or bank passwords.",
  },
  {
    icon: ShieldCheck,
    title: "Data privacy",
    desc: "We request only documents required for your checklist, keep records strictly for authorised engagements and never sell client data.",
  },
  {
    icon: Award,
    title: "CA-reviewed work",
    desc: "Regulated statutory filings and attestations are coordinated with authorised Chartered Accountants, Company Secretaries and advocates.",
  },
] as const;

export function TrustSection() {
  return (
    <Section tone="sage-pale" labelledBy="trust-h">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.45fr]">
        <div>
          <Badge tone="brass">Governance &amp; Assurance</Badge>
          <h2 id="trust-h" className="mt-4 text-3xl font-semibold leading-[1.15] text-olive sm:text-[40px]">
            Built for accountability across borders
          </h2>
          <span aria-hidden className="mt-3 block h-[2px] w-12 bg-brass" />
          <p className="mt-4 text-base leading-[1.6] text-ink sm:text-[17px]">
            {COMPANY.legalName} (CIN {COMPANY.cin}) is registered in Faridabad with corporate offices in New Delhi.
          </p>
          <p className="mt-2.5 text-sm leading-[1.6] text-muted">
            We deliver structured finance, statutory compliance, and web engineering to clients across India, the US, and global teams.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild variant="primary">
              <Link href="/about">About our firm</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/transparent-pricing">View pricing model</Link>
            </Button>
          </div>
        </div>

        <dl className="divide-y divide-sage border-y border-sage">
          {TRUST_PILLARS.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex flex-col gap-3 py-5 sm:flex-row sm:items-start sm:gap-5">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[4px] border border-sage bg-bone text-olive">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <dt className="font-display text-xl font-semibold text-olive">{title}</dt>
                <dd className="mt-1 text-sm leading-[1.6] text-ink">{desc}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}
