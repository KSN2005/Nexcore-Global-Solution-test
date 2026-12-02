import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { COMPANY } from "@/config/site";
import { Card } from "@/components/ui/card";
import { ContactForm } from "@/features/contact/components/ContactForm";

export const metadata: Metadata = { title: "Contact and consultation", description: "Book a consultation with NexCore Global Solution.", alternates: { canonical: "/contact" } };
type P = { searchParams: Promise<{ topic?: string; message?: string }> };

export default async function ContactPage({ searchParams }: P) {
  const sp = await searchParams;
  return (
    <>
    <PageHero title="Talk to NexCore" intro="Share what your business needs and our team will reply within one working day with clear next steps." />
    <div className="container-x section-y grid gap-12 lg:gap-14 lg:grid-cols-[1fr_1.5fr]">
      <div>
        <dl className="space-y-6">
          <div><dt className="text-sm text-muted">Phone</dt>{COMPANY.phones.map((p) => <dd key={p}><a className="num text-lg font-semibold hover:text-primary-text" href={`tel:${p.replace(/\s/g, "")}`}>{p}</a></dd>)}</div>
          <div><dt className="text-sm text-muted">Email</dt><dd><a className="text-lg font-semibold hover:text-primary-text" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></dd></div>
          <div><dt className="text-sm text-muted">Corporate office</dt><dd>{COMPANY.corporateOffice}</dd></div>
          <div><dt className="text-sm text-muted">Registered office</dt><dd>{COMPANY.registeredOffice}</dd></div>
        </dl>
      </div>
      <Card className="p-6 sm:p-8">
        <h2 className="mb-6 text-2xl font-bold">Request a consultation</h2>
        <ContactForm defaultTopic={sp.topic} defaultMessage={sp.message?.slice(0, 3500)} />
      </Card>
    </div>
    </>
  );
}
