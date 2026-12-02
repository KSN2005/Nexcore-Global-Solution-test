import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Button } from "@/components/ui/button";
import { COMPANY } from "@/config/site";

export interface LegalSection {
  heading: string;
  body: string;
}

export function LegalPage({
  title,
  intro,
  pendingTitle,
  pendingItems,
  verifiedSections,
}: {
  title: string;
  intro: string;
  pendingTitle: string;
  pendingItems: readonly string[];
  verifiedSections: readonly LegalSection[];
}) {
  return (
    <>
      <PageHero
        title={title}
        intro={intro}
        breadcrumb={
          <>
            <Link href="/" className="hover:text-bone">
              Home
            </Link>{" "}
            / {title}
          </>
        }
      />

      <div className="container-x section-y space-y-8">
        <div
          role="status"
          className="max-w-3xl rounded-[6px] border border-brass bg-bone p-5 text-sm leading-relaxed text-ink"
        >
          <p className="font-semibold text-olive">Pre-publication notice — approved text pending migration</p>
          <p className="mt-1.5">{pendingTitle}</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-muted">
            {pendingItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="max-w-3xl divide-y divide-sage border-y border-sage">
          {verifiedSections.map((sec) => (
            <section key={sec.heading} className="py-5">
              <h2 className="font-display text-xl font-semibold text-olive">{sec.heading}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-ink">{sec.body}</p>
            </section>
          ))}
        </div>

        <section className="max-w-3xl rounded-[6px] border border-sage bg-bone p-6">
          <h2 className="font-display text-xl font-semibold text-olive">Company &amp; grievance contact</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Legal entity</dt>
              <dd className="mt-0.5 font-semibold text-ink">{COMPANY.legalName}</dd>
            </div>
            <div>
              <dt className="text-muted">Registration</dt>
              <dd className="num mt-0.5 font-semibold text-ink">
                CIN {COMPANY.cin} · GSTIN {COMPANY.gstin}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Email &amp; phone</dt>
              <dd className="num mt-0.5 text-ink">
                <a href={`mailto:${COMPANY.email}`} className="text-olive underline underline-offset-4 hover:text-moss">
                  {COMPANY.email}
                </a>
                <span className="block">{COMPANY.phones.join(" · ")}</span>
              </dd>
            </div>
            <div>
              <dt className="text-muted">Registered office</dt>
              <dd className="mt-0.5 text-ink">{COMPANY.registeredOffice}</dd>
            </div>
          </dl>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/contact">Contact NexCore</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/about">Company details</Link>
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
