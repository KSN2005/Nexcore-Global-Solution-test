// Verified company facts only. Anything not confirmed by the company stays out.
export const COMPANY = {
  brand: "NexCore Global Solution",
  legalName: "NEXCORE GLOBAL SOLUTION PRIVATE LIMITED",
  tagline: "Everything Your Business Needs. One Global Partner.",
  cin: "U62099HR2026PTC148660",
  gstin: "06AALCN9348J1ZU",
  email: "info@nexcoreglobalsolution.com",
  phones: ["+91 93183 87366", "+91 79824 28480"],
  registeredOffice: "Plot No. 48, Gali No. 4, Agwanpur, Giriraj Vihar, Near Jaypee Public School, Faridabad, Haryana 121003",
  corporateOffice: "First Floor, H-04, Badarpur Extension, Tajpur, Near Badarpur Border Metro Station, New Delhi 110044",
  directors: ["Deepanshu Pandey", "Rahul Kumar Mishra"],
  social: {
    linkedin: "https://www.linkedin.com/company/nexcore-global-solution/",
    instagram: "https://www.instagram.com/nexcoreglobal",
  },
  url: process.env.APP_URL || "https://www.nexcoreglobalsolution.com",
} as const;

export const LOGO = {
  onWhite: "/assets/logo/nexcore-horizontal-on-white.svg",
  onIvory: "/assets/logo/nexcore-horizontal-on-ivory.svg",
  onCharcoal: "/assets/logo/nexcore-horizontal-on-charcoal.svg",
  stackedOnIvory: "/assets/logo/nexcore-stacked-on-ivory.svg",
  symbolOnIvory: "/assets/logo/nexcore-symbol-on-ivory.svg",
  symbolOnWhite: "/assets/logo/nexcore-symbol-on-white.svg",
  symbolOnCharcoal: "/assets/logo/nexcore-symbol-on-charcoal.svg",
} as const;

export type NavItem = { href: string; label: string };
export const MAIN_NAV: NavItem[] = [
  { href: "/services", label: "Services" },
  { href: "/calculators", label: "Calculators" },
  { href: "/resources", label: "Resources" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export const COUNTRIES = [
  { code: "IN", name: "India", status: "available" },
  { code: "US", name: "United States", status: "available" },
  { code: "AE", name: "United Arab Emirates", status: "not-confirmed" },
  { code: "GB", name: "United Kingdom", status: "not-confirmed" },
  { code: "CA", name: "Canada", status: "not-confirmed" },
  { code: "AU", name: "Australia", status: "not-confirmed" },
] as const;
