"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, Search, UserRound, X } from "lucide-react";
import { LOGO } from "@/config/site";
import { DIVISIONS } from "@/config/catalogue";
import { CountrySelect } from "./CountrySelect";
import { SearchDialog } from "./SearchDialog";
import { cn } from "@/lib/utils/cn";

const FINANCE_SLUGS = ["finance-accounting-compliance", "international-accounting", "business-software", "artificial-intelligence"] as const;
const BRAND_SLUGS = ["branding-printing", "technology-software"] as const;

const FINANCE_PILLAR = FINANCE_SLUGS
  .map((slug) => DIVISIONS.find((d) => d.slug === slug))
  .filter((d): d is NonNullable<typeof d> => !!d);

const BRAND_PILLAR = BRAND_SLUGS
  .map((slug) => DIVISIONS.find((d) => d.slug === slug))
  .filter((d): d is NonNullable<typeof d> => !!d);

const RESOURCES_ITEMS = [
  { href: "/resources#blog", label: "Blog" },
  { href: "/resources#guides", label: "Guides" },
  { href: "/resources#faqs", label: "FAQs" },
] as const;

type MenuKind = "services" | "resources" | null;

export function Header() {
  const path = usePathname();
  const [openMenu, setOpenMenu] = useState<MenuKind>(null);
  const [mobile, setMobile] = useState(false);
  const [mobileServices, setMobileServices] = useState(false);
  const [mobileResources, setMobileResources] = useState(false);
  const [search, setSearch] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverOpenedAt = useRef(0);

  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpenMenu(null);
    setMobile(false);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setMobile(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpenMenu(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick);
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!mobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [mobile]);

  const enterMenu = (m: Exclude<MenuKind, null>) => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpenMenu((prev) => {
      if (prev !== m) hoverOpenedAt.current = Date.now();
      return m;
    });
  };
  const toggleMenu = (m: Exclude<MenuKind, null>) => {
    setOpenMenu((v) => {
      if (v === m && Date.now() - hoverOpenedAt.current < 350) return m;
      return v === m ? null : m;
    });
  };
  const leaveMenu = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpenMenu(null), 130);
  };

  const isActive = (href: string) => {
    if (href === "/resources") return path.startsWith("/resources") || path.startsWith("/blog");
    return path.startsWith(href);
  };

  const linkCls = (active: boolean) =>
    cn(
      "inline-flex items-center gap-1 rounded-[4px] px-1 py-2 font-sans text-[15px] font-medium transition-colors duration-200 xl:px-1.5",
      active ? "text-olive underline decoration-brass decoration-2 underline-offset-[6px]" : "text-ink hover:text-olive",
    );

  return (
    <header className="sticky top-0 z-40 lg:-top-9">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 lg:focus:top-12 focus:z-50 focus:rounded-[4px] focus:bg-bone focus:px-3 focus:py-2 focus:text-ink">
        Skip to content
      </a>

      {/* Top strip: 36px, Deep Moss #22301F, scrolls off naturally before navbar sticks */}
      <div className="hidden h-9 bg-moss text-[13px] text-parchment lg:block">
        <div className="container-x flex h-9 items-center justify-between gap-4">
          <p className="text-parchment/85">Registered in Faridabad · Office in Delhi · Global delivery</p>
          <div className="flex items-center gap-5">
            <CountrySelect />
            <button
              type="button"
              onClick={() => setSearch(true)}
              className="inline-flex items-center gap-1.5 rounded-[4px] text-parchment/90 transition-colors duration-200 hover:text-parchment"
            >
              <Search className="size-3.5" aria-hidden />
              <span>Search</span>
              <kbd className="rounded-[4px] border border-sage/45 px-1.5 py-0.5 text-[11px] leading-none text-sage-pale">Ctrl K</kbd>
            </button>
            <Link href="/login" className="inline-flex items-center gap-1.5 rounded-[4px] text-parchment/90 transition-colors duration-200 hover:text-parchment">
              <UserRound className="size-3.5" aria-hidden />
              <span>Client Login</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main navbar: 72px, Parchment #EFE9DA, 1px sage bottom border */}
      <div className="border-b border-sage bg-parchment text-ink">
        <div ref={wrap} className="container-x relative flex h-[72px] items-center justify-between gap-3">
          <Link href="/" aria-label="NexCore Global Solution, home" className="shrink-0 rounded-[4px]">
            <Image
              src={LOGO.onIvory}
              alt="NexCore Global Solution Private Limited"
              width={210}
              height={37}
              priority
              className="h-5 w-auto min-[380px]:h-6 sm:h-7 lg:h-6 xl:h-9"
            />
          </Link>

          {/* Desktop 5-link center navigation */}
          <nav aria-label="Main" className="hidden items-center gap-1.5 whitespace-nowrap lg:flex xl:gap-6">
            {/* 1. Services mega menu trigger */}
            <div
              className="relative"
              onMouseEnter={() => enterMenu("services")}
              onMouseLeave={leaveMenu}
            >
              <button
                type="button"
                aria-expanded={openMenu === "services"}
                aria-controls="mega-services"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleMenu("services");
                }}
                className={linkCls(isActive("/services"))}
              >
                <span>Services</span>
                <ChevronDown className={cn("size-4 transition-transform duration-200", openMenu === "services" && "rotate-180")} aria-hidden />
              </button>
            </div>

            {/* 2. Calculators */}
            <Link href="/calculators" aria-current={isActive("/calculators") ? "page" : undefined} className={linkCls(isActive("/calculators"))}>
              Calculators
            </Link>

            {/* 3. Resources dropdown */}
            <div
              className="relative"
              onMouseEnter={() => enterMenu("resources")}
              onMouseLeave={leaveMenu}
            >
              <button
                type="button"
                aria-expanded={openMenu === "resources"}
                aria-controls="menu-resources"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleMenu("resources");
                }}
                className={linkCls(isActive("/resources"))}
              >
                <span>Resources</span>
                <ChevronDown className={cn("size-4 transition-transform duration-200", openMenu === "resources" && "rotate-180")} aria-hidden />
              </button>

              <div
                id="menu-resources"
                hidden={openMenu !== "resources"}
                className={cn(
                  "absolute left-0 top-full z-40 w-44 pt-2 transition-opacity duration-200",
                  openMenu === "resources" ? "block opacity-100" : "hidden opacity-0",
                )}
              >
                <ul className="rounded-[6px] border border-sage bg-bone py-1.5">
                  {RESOURCES_ITEMS.map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        onClick={() => setOpenMenu(null)}
                        className="block px-4 py-2 text-[15px] font-medium text-ink transition-colors duration-200 hover:bg-sage-pale/60 hover:text-olive"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 5. About */}
            <Link href="/about" aria-current={isActive("/about") ? "page" : undefined} className={linkCls(isActive("/about"))}>
              About
            </Link>

            {/* 6. Contact */}
            <Link href="/contact" aria-current={isActive("/contact") ? "page" : undefined} className={linkCls(isActive("/contact"))}>
              Contact
            </Link>
          </nav>

          {/* Desktop right CTA */}
          <div className="hidden shrink-0 items-center whitespace-nowrap lg:flex">
            <Link
              href="/contact"
              className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-[4px] bg-olive px-3.5 text-[15px] font-medium text-parchment transition-colors duration-200 hover:bg-moss xl:px-4"
            >
              Book Consultation
            </Link>
          </div>

          {/* Mobile right controls (< 1024px): Book Consultation + Hamburger */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:hidden">
            <Link
              href="/contact"
              className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-[4px] bg-olive px-2.5 text-xs font-medium text-parchment transition-colors duration-200 hover:bg-moss min-[380px]:h-10 min-[380px]:px-3.5 min-[380px]:text-sm"
            >
              Book Consultation
            </Link>
            <button
              type="button"
              aria-label="Menu"
              aria-expanded={mobile}
              aria-controls="mobile-nav"
              onClick={() => setMobile(true)}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-[4px] border border-sage text-olive transition-colors duration-200 hover:bg-sage-pale min-[380px]:size-10"
            >
              <Menu className="size-5" aria-hidden />
            </button>
          </div>

          {/* Services Mega Menu (always rendered in HTML, hidden when closed) */}
          <div
            id="mega-services"
            hidden={openMenu !== "services"}
            onMouseEnter={() => enterMenu("services")}
            onMouseLeave={leaveMenu}
            className={cn(
              "absolute inset-x-0 top-full z-40 pt-2 transition-opacity duration-200",
              openMenu === "services" ? "hidden opacity-100 lg:block" : "hidden opacity-0",
            )}
          >
            <div className="rounded-[6px] border border-sage bg-bone">
              <div className="grid gap-8 p-7 md:grid-cols-[1.35fr_1fr]">
                <div>
                  <p className="border-b border-sage/60 pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                    Finance and Accounting
                  </p>
                  <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                    {FINANCE_PILLAR.map((d) => (
                      <li key={d.slug}>
                        <Link
                          href={`/services/${d.slug}`}
                          onClick={() => setOpenMenu(null)}
                          className="group block rounded-[4px] p-2 transition-colors duration-200 hover:bg-sage-pale/60"
                        >
                          <span className="block font-sans text-[15px] font-medium text-ink group-hover:text-olive">{d.name}</span>
                          <span className="num mt-0.5 block text-[13px] text-muted">{d.services.length} services</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="border-b border-sage/60 pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                    Branding and Web
                  </p>
                  <ul className="mt-4 space-y-4">
                    {BRAND_PILLAR.map((d) => (
                      <li key={d.slug}>
                        <Link
                          href={`/services/${d.slug}`}
                          onClick={() => setOpenMenu(null)}
                          className="group block rounded-[4px] p-2 transition-colors duration-200 hover:bg-sage-pale/60"
                        >
                          <span className="block font-sans text-[15px] font-medium text-ink group-hover:text-olive">{d.name}</span>
                          <span className="num mt-0.5 block text-[13px] text-muted">{d.services.length} services</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-sage/60 px-7 py-3.5 text-[14px] font-medium">
                <Link href="/services" onClick={() => setOpenMenu(null)} className="text-olive underline underline-offset-4 hover:text-moss">
                  View all services
                </Link>
                <Link href="/industries" onClick={() => setOpenMenu(null)} className="text-olive underline underline-offset-4 hover:text-moss">
                  Industries we serve
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-screen mobile menu on Parchment (< 1024px) */}
      {mobile && (
        <div
          id="mobile-nav"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
          className="fixed inset-0 z-50 flex flex-col bg-parchment text-ink lg:hidden"
        >
          <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-sage px-5">
            <Link href="/" onClick={() => setMobile(false)} aria-label="NexCore Global Solution, home">
              <Image src={LOGO.onIvory} alt="NexCore Global Solution Private Limited" width={190} height={34} className="h-7 w-auto" />
            </Link>
            <button
              type="button"
              onClick={() => setMobile(false)}
              aria-label="Close menu"
              className="inline-flex size-10 items-center justify-center rounded-[4px] border border-sage text-olive hover:bg-sage-pale"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>

          <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-5 py-4">
            <ul className="divide-y divide-sage/60">
              {/* 1. Services expandable */}
              <li>
                <button
                  type="button"
                  aria-expanded={mobileServices}
                  onClick={() => setMobileServices((v) => !v)}
                  className={cn("flex w-full items-center justify-between py-3.5 text-left text-[15px] font-medium", isActive("/services") && "text-olive")}
                >
                  <span>Services</span>
                  <ChevronDown className={cn("size-4 transition-transform duration-200", mobileServices && "rotate-180")} aria-hidden />
                </button>
                {mobileServices && (
                  <div className="space-y-4 pb-4 pl-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">Finance and Accounting</p>
                      <ul className="mt-1.5 space-y-1">
                        {FINANCE_PILLAR.map((d) => (
                          <li key={d.slug}>
                            <Link href={`/services/${d.slug}`} onClick={() => setMobile(false)} className="block py-1.5 text-sm text-ink hover:text-olive">
                              {d.name} <span className="num text-xs text-muted">({d.services.length})</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted">Branding and Web</p>
                      <ul className="mt-1.5 space-y-1">
                        {BRAND_PILLAR.map((d) => (
                          <li key={d.slug}>
                            <Link href={`/services/${d.slug}`} onClick={() => setMobile(false)} className="block py-1.5 text-sm text-ink hover:text-olive">
                              {d.name} <span className="num text-xs text-muted">({d.services.length})</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap gap-4 pt-1 text-sm font-medium">
                      <Link href="/services" onClick={() => setMobile(false)} className="text-olive underline underline-offset-4">
                        View all services
                      </Link>
                      <Link href="/industries" onClick={() => setMobile(false)} className="text-olive underline underline-offset-4">
                        Industries we serve
                      </Link>
                    </div>
                  </div>
                )}
              </li>

              {/* 2. Calculators */}
              <li>
                <Link href="/calculators" onClick={() => setMobile(false)} className={cn("block py-3.5 text-[15px] font-medium", isActive("/calculators") && "text-olive underline decoration-brass decoration-2 underline-offset-4")}>
                  Calculators
                </Link>
              </li>

              {/* 3. Resources expandable */}
              <li>
                <button
                  type="button"
                  aria-expanded={mobileResources}
                  onClick={() => setMobileResources((v) => !v)}
                  className={cn("flex w-full items-center justify-between py-3.5 text-left text-[15px] font-medium", isActive("/resources") && "text-olive")}
                >
                  <span>Resources</span>
                  <ChevronDown className={cn("size-4 transition-transform duration-200", mobileResources && "rotate-180")} aria-hidden />
                </button>
                {mobileResources && (
                  <ul className="space-y-1 pb-3 pl-3">
                    {RESOURCES_ITEMS.map((item) => (
                      <li key={item.label}>
                        <Link href={item.href} onClick={() => setMobile(false)} className="block py-1.5 text-sm text-ink hover:text-olive">
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>

              {/* 5. About */}
              <li>
                <Link href="/about" onClick={() => setMobile(false)} className={cn("block py-3.5 text-[15px] font-medium", isActive("/about") && "text-olive underline decoration-brass decoration-2 underline-offset-4")}>
                  About
                </Link>
              </li>

              {/* 6. Contact */}
              <li>
                <Link href="/contact" onClick={() => setMobile(false)} className={cn("block py-3.5 text-[15px] font-medium", isActive("/contact") && "text-olive underline decoration-brass decoration-2 underline-offset-4")}>
                  Contact
                </Link>
              </li>
            </ul>
          </nav>

          {/* Mobile bottom bar: Client Login and Currency Switcher */}
          <div className="shrink-0 space-y-3 border-t border-sage bg-bone p-5">
            <Link
              href="/login"
              onClick={() => setMobile(false)}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[4px] border border-sage px-3 py-2 text-[15px] font-semibold text-ink transition-colors hover:border-olive hover:text-olive active:translate-y-px"
            >
              <UserRound className="size-4 shrink-0" aria-hidden />
              <span>Client Login</span>
            </Link>
            <div className="flex items-center justify-between border-t border-sage/50 pt-3">
              <CountrySelect />
              <button
                type="button"
                onClick={() => {
                  setMobile(false);
                  setSearch(true);
                }}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-olive"
              >
                <Search className="size-3.5" aria-hidden />
                <span>Search</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <SearchDialog open={search} onOpenChange={setSearch} />
    </header>
  );
}
