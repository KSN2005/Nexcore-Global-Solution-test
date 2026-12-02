import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CoreWidget } from "@/features/core/components/CoreWidget";
import { COMPANY } from "@/config/site";
import { safeJsonLd } from "@/lib/utils/api";

const orgLd = {
  "@context": "https://schema.org", "@type": "Organization", name: COMPANY.legalName, alternateName: COMPANY.brand,
  url: COMPANY.url, email: COMPANY.email, telephone: COMPANY.phones[0], logo: `${COMPANY.url}/assets/logo/nexcore-stacked-on-ivory.svg`,
  sameAs: Object.values(COMPANY.social),
  address: { "@type": "PostalAddress", streetAddress: COMPANY.registeredOffice, addressRegion: "Haryana", addressCountry: "IN" },
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <CoreWidget />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(orgLd) }} />
    </>
  );
}
