import Link from "next/link";
import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { DIVISIONS } from "@/config/catalogue";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Products", description: "NexCore Billing, CRM, Accounting, Client Portal and the CORE AI platform.", alternates: { canonical: "/products" } };
const products = DIVISIONS.find((d) => d.slug === "business-software")!.services;

export default function ProductsPage() {
  return (
    <>
    <PageHero title="Products" intro={<>Software products we are building on the same platform as this website; each will be marked available when it opens for sale.</>} />
    <div className="container-x section-y">
      <div className="grid gap-5 md:grid-cols-2">
        {products.map((p) => (
          <Card key={p.name} className="p-7">
            <h2 className="text-2xl font-bold">{p.name}</h2>
            <p className="mt-2 text-muted">{p.summary.replace(/ (In development|Currently in demo mode)\.$/, "")}</p>
            <Badge className="mt-4">{p.name.startsWith("CORE") ? "Demo mode" : "In development"}</Badge>
          </Card>
        ))}
      </div>
      <Button asChild className="mt-10"><Link href={`/contact?topic=Website%20or%20software&message=${encodeURIComponent("I'd like early access to NexCore software.")}`}>Ask for early access</Link></Button>
    </div>
    </>
  );
}
