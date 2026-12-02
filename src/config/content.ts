// Editorial content that will move into the CMS. Facts only: no statistics, reviews or certifications.
export const INDUSTRIES = [
  { slug: "startups", name: "Startups", need: "Incorporation, Startup India recognition, first books and a website.", services: [["finance-accounting-compliance", "company-registration"], ["technology-software", "business-website-development"]] },
  { slug: "msmes", name: "MSMEs", need: "Udyam registration, GST returns, monthly accounting and MIS.", services: [["finance-accounting-compliance", "msme-udyam-registration"], ["finance-accounting-compliance", "gst-returns"], ["finance-accounting-compliance", "mis-reports"]] },
  { slug: "e-commerce", name: "E-commerce sellers", need: "GST for marketplaces, settlement reconciliation and an online store.", services: [["finance-accounting-compliance", "gst-registration"], ["technology-software", "e-commerce-websites"]] },
  { slug: "importers-exporters", name: "Importers and exporters", need: "IEC registration and GST compliance for exports.", services: [["finance-accounting-compliance", "iec-registration"], ["finance-accounting-compliance", "gst-returns"]] },
  { slug: "cpa-firms", name: "CPA and accounting firms", need: "Offshore bookkeeping, month-end close and review-ready workpapers.", services: [["international-accounting", "international-bookkeeping"], ["international-accounting", "month-end-closing"], ["international-accounting", "virtual-finance-teams"]] },
  { slug: "food-businesses", name: "Restaurants and food businesses", need: "FSSAI, Shops and Establishment registration and billing.", services: [["finance-accounting-compliance", "fssai-registration"], ["technology-software", "billing-software-development"]] },
  { slug: "manufacturing", name: "Manufacturing and trading", need: "Inventory, payroll and financial reports for bank finance.", services: [["technology-software", "inventory-software"], ["finance-accounting-compliance", "payroll"], ["finance-accounting-compliance", "financial-advisory"]] },
  { slug: "professional-services", name: "Professional services", need: "Books, invoicing, a credible website and brand.", services: [["finance-accounting-compliance", "accounting"], ["branding-printing", "brand-identity"]] },
] as const;

export const STEPS = [
  ["Tell us what you need", "Use the contact form, call us, or describe it to CORE."],
  ["Get an itemised proposal", "Our fee, government fees and tax shown separately."],
  ["Complete onboarding", "Agree the scope and start date. Nothing begins without your go-ahead."],
  ["Share documents", "You get a checklist for your service and send only what's needed."],
  ["Track progress", "Every stage is visible, with who is handling it."],
  ["Ongoing support", "Reminders and a filing calendar keep recurring compliance on time."],
] as const;

export const STRENGTHS = [
  ["A registered private limited company", "NEXCORE GLOBAL SOLUTION PRIVATE LIMITED, CIN U62099HR2026PTC148660, with offices in Faridabad and New Delhi."],
  ["Quotes you can read", "Professional fees, government fees and taxes are always listed separately."],
  ["Honest about limits", "Work that legally needs a CA, CS or advocate is flagged and coordinated through one."],
  ["Finance and technology together", "The team that keeps your books can also build the software you run them on."],
  ["Fully online", "Documents, approvals and updates happen online, wherever your business is."],
] as const;
