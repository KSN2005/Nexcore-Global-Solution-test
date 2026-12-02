"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Building2, ChevronDown, ChevronRight, Mail, MapPin, Phone } from "lucide-react";
import { COMPANY, LOGO } from "@/config/site";

const SERVICES_LINKS = [
  { href: "/services/finance-accounting-compliance", label: "Finance and Compliance" },
  { href: "/services/international-accounting", label: "International Accounting" },
  { href: "/services/technology-software", label: "Technology" },
  { href: "/services/branding-printing", label: "Branding and Printing" },
  { href: "/services/artificial-intelligence", label: "AI and Automation" },
  { href: "/services/business-software", label: "Business Software" },
] as const;

const COMPANY_LINKS = [
  { href: "/about", label: "About NexCore" },
  { href: "/industries", label: "Industries" },
  { href: "/solutions", label: "Country Solutions" },
  { href: "/products", label: "Products" },
  { href: "/core", label: "CORE Assistant" },
  { href: "/contact", label: "Contact" },
] as const;

const LINK_CLS =
  "group flex items-center gap-2 text-[15px] leading-[22px] text-sage-pale transition-colors hover:text-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-pale xl:whitespace-nowrap";

export function Footer() {
  const [openCol, setOpenCol] = useState<{ services: boolean; company: boolean }>({
    services: false,
    company: false,
  });

  const toggle = (key: "services" | "company") =>
    setOpenCol((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <footer className="relative overflow-hidden border-t border-olive bg-moss text-parchment">
      {/* Main footer band */}
      <div className="relative mx-auto w-full max-w-[1200px] px-6 py-10 md:py-12">
        <Image
          src={LOGO.symbolOnCharcoal}
          alt=""
          width={520}
          height={302}
          aria-hidden
          className="pointer-events-none absolute -right-4 top-1/2 hidden w-[320px] -translate-y-1/2 select-none opacity-[0.07] md:block"
        />
        <div className="relative z-10 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,3.8fr)_minmax(0,2.4fr)_minmax(0,1.9fr)_minmax(0,3.9fr)] md:gap-5">
          {/* Column 1: Brand identity, short divider, company legal details */}
          <div className="order-1 min-w-0 md:order-1">
            <Link
              href="/"
              aria-label="NexCore Global Solution home"
              className="inline-block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-pale"
            >
              <Image
                src={LOGO.onCharcoal}
                alt="NexCore Global Solution Private Limited"
                width={220}
                height={39}
                className="h-9 w-auto"
              />
            </Link>
            <p className="mt-3 text-[15px] leading-[22px] text-sage-pale">
              Accounting, compliance and technology.
            </p>

            <span className="mt-5 block h-px w-48 bg-sage/60" aria-hidden="true" />

            <p className="mt-5 text-[17px] font-semibold leading-[23px] text-parchment lg:text-[18px]">
              NexCore Global Solution Private Limited
            </p>
            <p className="mt-2 flex flex-col gap-y-0.5 text-[12px] leading-[1.45] text-sage lg:flex-row lg:flex-nowrap lg:items-center lg:gap-x-1.5 lg:text-[11.5px]">
              <span className="whitespace-nowrap">CIN {COMPANY.cin}</span>
              <span className="hidden lg:inline" aria-hidden="true">|</span>
              <span className="whitespace-nowrap">GSTIN {COMPANY.gstin}</span>
            </p>
          </div>

          {/* Column 2: Services (desktop col 2, mobile item 3 accordion) */}
          <AccordionColumn
            id="footer-services"
            title="Services"
            links={SERVICES_LINKS}
            open={openCol.services}
            onToggle={() => toggle("services")}
            className="order-3 border-t border-olive pt-4 md:order-2 md:border-t-0 md:pt-0"
          />

          {/* Column 3: Company (desktop col 3, mobile item 4 accordion) */}
          <AccordionColumn
            id="footer-company"
            title="Company"
            links={COMPANY_LINKS}
            open={openCol.company}
            onToggle={() => toggle("company")}
            className="order-4 border-t border-olive pt-4 md:order-3 md:border-t-0 md:pt-0"
          />

          {/* Column 4: Contact (desktop col 4, mobile item 2) */}
          <div className="order-2 min-w-0 border-t border-olive pt-4 md:order-4 md:border-t-0 md:pt-0">
            <h2 className="font-display text-[18px] font-semibold leading-[24px] text-parchment">
              Contact
            </h2>
            <span className="mt-2 block h-[2px] w-6 bg-brass" aria-hidden="true" />

            <div className="mt-4 space-y-3 md:mt-5">
              <a
                href={`mailto:${COMPANY.email}`}
                className="flex items-center gap-2.5 break-all text-[15px] leading-[22px] text-parchment underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-pale sm:break-normal sm:text-[16px]"
              >
                <Mail className="size-4 shrink-0 text-sage" aria-hidden="true" />
                <span>{COMPANY.email}</span>
              </a>
              {COMPANY.phones.map((phone) => (
                <a
                  key={phone}
                  href={`tel:${phone.replace(/\s/g, "")}`}
                  className="num flex items-center gap-2.5 text-[16px] leading-[22px] text-parchment underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-pale"
                >
                  <Phone className="size-4 shrink-0 text-sage" aria-hidden="true" />
                  <span>{phone}</span>
                </a>
              ))}
            </div>

            <div className="mt-3.5 space-y-2.5 text-[13px] leading-[1.4] text-sage">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-sage" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-sage-pale">Registered office:</p>
                  <p>{COMPANY.registeredOffice}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Building2 className="mt-0.5 size-4 shrink-0 text-sage" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-sage-pale">Corporate office:</p>
                  <p>{COMPANY.corporateOffice}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Clear reserved dock slot in lower-center padding zone so Ask CORE never overlaps links, addresses, or watermark */}
        <div
          data-core-dock="desktop"
          className="pointer-events-none hidden md:block md:absolute md:bottom-2 md:left-[50%] md:h-[50px] md:w-[152px]"
          aria-hidden="true"
        />
      </div>

      {/* Bottom legal & social bar on Deep Moss separated by 1px sage/olive rule */}
      <div className="relative z-10 mx-auto w-full max-w-[1200px] px-6">
        <div className="border-t border-sage/55 py-3.5">
          <div className="flex flex-col items-start justify-between gap-4 text-[13px] leading-[20px] md:flex-row md:items-center">
            <p className="text-sage">
              © {new Date().getFullYear()} NexCore Global Solution Private Limited
            </p>

            {/* Centered social links: Instagram | LinkedIn */}
            <div className="flex items-center gap-4">
              <a
                href={COMPANY.social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="inline-flex size-7 items-center justify-center rounded-[4px] text-parchment transition-colors hover:text-sage-pale focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-pale"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="size-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>
              <span className="h-5 w-px bg-sage/50" aria-hidden="true" />
              <a
                href={COMPANY.social.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="inline-flex size-7 items-center justify-center rounded-[4px] text-parchment transition-colors hover:text-sage-pale focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-pale"
              >
                <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
                  <rect x="2" y="2" width="20" height="20" rx="3.5" fill="currentColor" />
                  <path
                    d="M7.6 10.2v6.2M7.6 7.4v.1M11.3 16.4v-6.2m0 2.3c0-1.4 1.1-2.4 2.4-2.4s2.3 1 2.3 2.6v3.7"
                    fill="none"
                    className="text-moss"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </a>
            </div>

            <nav aria-label="Legal and page navigation" className="flex flex-wrap items-center gap-3">
              <Link
                href="/privacy"
                className="text-sage-pale transition-colors hover:text-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-pale"
              >
                Privacy
              </Link>
              <span className="h-3.5 w-px bg-sage/50" aria-hidden="true" />
              <Link
                href="/terms"
                className="text-sage-pale transition-colors hover:text-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-pale"
              >
                Terms
              </Link>
              <span className="h-3.5 w-px bg-sage/50" aria-hidden="true" />
              <a
                href="#top"
                className="text-sage-pale transition-colors hover:text-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-pale"
              >
                Back to top ↑
              </a>
            </nav>
          </div>
        </div>
        {/* Reserved bottom spacer on mobile so floating launcher never overlaps legal links */}
        <div data-core-dock="mobile" className="h-16 md:hidden" aria-hidden="true" />
      </div>
    </footer>
  );
}

function AccordionColumn({
  id,
  title,
  links,
  open,
  onToggle,
  className,
}: {
  id: string;
  title: string;
  links: readonly { href: string; label: string }[];
  open: boolean;
  onToggle: () => void;
  className: string;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      {/* Mobile accordion trigger (< 768px) */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center justify-between text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage-pale md:hidden"
      >
        <span>
          <span className="block font-display text-[18px] font-semibold leading-[24px] text-parchment">
            {title}
          </span>
          <span className="mt-2 block h-[2px] w-6 bg-brass" aria-hidden="true" />
        </span>
        <ChevronDown
          className={`size-5 shrink-0 text-sage-pale transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {/* Desktop static heading (>= 768px) */}
      <div className="hidden md:block">
        <h2 className="font-display text-[18px] font-semibold leading-[24px] text-parchment">
          {title}
        </h2>
        <span className="mt-2 block h-[2px] w-6 bg-brass" aria-hidden="true" />
      </div>

      <ul
        id={id}
        className={`${open ? "mt-4 block" : "hidden"} space-y-3 text-[15px] leading-[22px] md:mt-5 md:block`}
      >
        {links.map((item) => (
          <li key={item.href} className="min-w-0">
            <Link href={item.href} className={LINK_CLS}>
              <ChevronRight className="size-3.5 shrink-0 text-sage transition-colors group-hover:text-parchment" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
