/**
 * Service catalogue seed. `npm run seed` loads this into MongoDB; the site then
 * reads services from the database. Prices are never set here: every service is
 * quote-based until an admin sets pricing (Phase 2).
 */
export type FAQ = { q: string; a: string };
export type ServiceSeed = {
  slug?: string;
  name: string;
  summary: string;
  documents?: string[];
  process?: string[];
  faqs?: FAQ[];
  popular?: boolean;
  /** Work that must be signed by an authorised practitioner (CA, CS, advocate). */
  regulated?: boolean;
  keywords?: string[];
};
export type DivisionSeed = {
  slug: string;
  name: string;
  short: string;
  summary: string;
  defaultProcess: string[];
  defaultNeeds: string[];
  services: ServiceSeed[];
};

export function slugify(s: string) {
  return s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const COMPLIANCE_PROCESS = [
  "Free first call to confirm what applies to your business",
  "You receive a document checklist and an itemised quote",
  "We prepare and file, and share every acknowledgement with you",
  "Reminders for renewals and follow-up filings",
];

export const DIVISIONS: DivisionSeed[] = [
  {
    slug: "finance-accounting-compliance",
    name: "Finance, Accounting and Compliance",
    short: "Finance & Compliance",
    summary: "Accounting, GST, income tax, payroll, company filings and the registrations a business needs to operate in India.",
    defaultProcess: COMPLIANCE_PROCESS,
    defaultNeeds: ["PAN of the business or proprietor", "Contact person's Aadhaar and mobile number", "Access to existing records, if any"],
    services: [
      { name: "Accounting", summary: "Monthly books kept accurately, reconciled and ready for tax filings and decisions.", popular: true,
        documents: ["Bank statements for every account", "Sales and purchase invoices", "Expense bills and receipts", "Access to existing accounting software, if any"],
        process: ["Agree the chart of accounts and reporting calendar", "Record and reconcile transactions every month", "Monthly profit and loss and balance sheet", "Year-end support for audit and tax filing"] },
      { name: "Bookkeeping", summary: "Day-to-day recording of sales, purchases, receipts and payments.",
        documents: ["Bank statements", "Sales and purchase invoices", "Petty cash records"] },
      { name: "GST Registration", summary: "New GSTIN for proprietorships, partnerships, LLPs and companies.", popular: true,
        documents: ["PAN of the business (or proprietor)", "Aadhaar and photograph of proprietor, partners or directors",
          "Proof of business address: electricity bill, rent agreement or property document", "No-objection letter from the owner if the premises are rented or shared",
          "Bank account proof: cancelled cheque or statement", "Certificate of incorporation or partnership deed, where applicable", "Authorisation letter or board resolution for the signatory"],
        process: ["Check whether registration is mandatory or optional for you", "Prepare and file the application on the GST portal", "Respond to any query raised by the officer", "Share the GST certificate and explain your filing calendar"],
        faqs: [{ q: "Is GST registration mandatory for my business?", a: "It becomes mandatory once turnover crosses the threshold for your state and type of supply, and for some businesses regardless of turnover, such as most inter-state suppliers of goods and many e-commerce sellers. We check which rule applies to you before filing." },
               { q: "Can I register from home?", a: "Yes. A residential address can be the principal place of business if you have valid address proof and, where needed, the owner's consent." }] },
      { name: "GST Returns", summary: "Monthly or quarterly GSTR-1 and GSTR-3B, plus annual returns and reconciliation.", popular: true,
        documents: ["Sales invoices, credit and debit notes", "Purchase invoices", "GST portal login, shared securely"],
        process: ["Collect the month's invoices", "Reconcile purchases with GSTR-2B", "Prepare returns and share them for your approval", "File and send acknowledgements"] },
      { name: "Income Tax Returns", summary: "ITR filing for individuals, firms and companies, with notices handled if they arrive.", popular: true,
        documents: ["PAN and Aadhaar", "Form 16 from your employer, if salaried", "Annual Information Statement (AIS) and Form 26AS", "Bank interest certificates", "Capital gains statements", "Proof of deductions claimed"],
        faqs: [{ q: "What is the deadline for filing?", a: "For individuals who don't need an audit it is usually 31 July after the financial year ends, unless the government extends it. Audited cases have later dates." }] },
      { name: "TDS Returns", summary: "Quarterly TDS returns (24Q, 26Q and others) and Form 16/16A generation.",
        documents: ["TAN", "Details of payments and tax deducted", "Challans for TDS deposited", "PAN of each deductee"] },
      { name: "Payroll", summary: "Monthly salary processing with payslips, PF, ESIC and professional tax handled.",
        documents: ["Employee master data", "Attendance and leave records", "Salary structures", "PF and ESIC registration details"] },
      { name: "ROC Compliance", summary: "Annual MCA filings, director KYC and event-based forms for companies and LLPs.", popular: true,
        documents: ["Audited financial statements and auditor's report", "Minutes of board meetings and AGM", "Shareholding details", "Directors' DIN and contact details"],
        process: ["Prepare the compliance calendar for the year", "Draft resolutions and filings", "File forms such as AOC-4 and MGT-7/7A, and DIR-3 KYC", "Maintain the statutory register of filings"] },
      { name: "Company Registration", summary: "Private limited and one-person company incorporation through SPICe+.", popular: true,
        documents: ["PAN and Aadhaar of each director and shareholder", "Passport-size photographs", "Address proof of directors: recent bank statement or utility bill",
          "Registered office proof: utility bill not older than two months and owner's no-objection letter", "Two or more proposed company names"],
        process: ["Name check and reservation", "Digital signatures for directors", "SPICe+ filing with MoA and AoA", "Certificate of incorporation, with PAN and TAN"],
        faqs: [{ q: "How many directors does a private limited company need?", a: "At least two directors and two shareholders, with at least one director resident in India. A one-person company needs one." }] },
      { name: "LLP Registration", summary: "Limited liability partnership incorporation and the LLP agreement filing that follows.",
        documents: ["PAN and Aadhaar of each partner", "Photographs and address proof of partners", "Registered office proof and owner's no-objection letter", "Proposed LLP names"],
        faqs: [{ q: "How many partners are needed?", a: "At least two designated partners, and at least one of them must be resident in India." }] },
      { name: "MSME Registration", slug: "msme-udyam-registration", summary: "Udyam registration so your business can access MSME benefits.",
        documents: ["Aadhaar of the proprietor, managing partner or director", "PAN of the business", "GSTIN, where you have one", "Bank account details"],
        faqs: [{ q: "Is there a government fee?", a: "No. Udyam registration on the government portal is free. You pay only our professional fee if you want us to handle it." }] },
      { name: "IEC Registration", summary: "Importer Exporter Code from DGFT, needed to import or export.",
        documents: ["PAN of the business", "Address proof of the business", "Cancelled cheque or bank certificate", "Digital signature or Aadhaar-linked mobile"] },
      { name: "FSSAI Registration", summary: "Food business registration or state/central licence, depending on your size and activity.",
        documents: ["Photo ID of the proprietor or directors", "Business address proof", "List of food products or categories", "Layout plan and equipment list for licences"] },
      { name: "Trademark Assistance", summary: "Search, filing and follow-up for your brand name or logo.", popular: true, regulated: true,
        documents: ["Brand name and logo file", "Applicant details", "Description of goods or services", "Udyam or Startup India certificate, if you have one", "Date of first use, if already in use"],
        process: ["Search for conflicting marks", "Choose the right class", "File the application", "Track examination and publication, and coordinate replies with an advocate where needed"],
        faqs: [{ q: "When can I use the ™ and ® symbols?", a: "You can use ™ once you have applied. ® can be used only after the trademark is registered." }] },
      { name: "Financial Statements", summary: "Profit and loss, balance sheet and cash flow prepared from your books." },
      { name: "MIS Reports", summary: "Monthly management reports that show margins, cash and receivables at a glance." },
      { name: "Financial Advisory", summary: "Project reports, CMA data and financial models for loans and investors." },
      { name: "Business Registration and Licences", summary: "Shops and Establishment, professional tax, PF, ESIC and other licences you need to operate." },
    ],
  },
  {
    slug: "international-accounting",
    name: "International Accounting",
    short: "International Accounting",
    summary: "Remote bookkeeping, month-end close and reporting for CPA firms and businesses abroad, delivered by our team in India.",
    defaultProcess: ["Scope call and a short paid pilot", "Secure access to your accounting software", "Agreed monthly calendar and review checklist", "Monthly delivery with a reviewer sign-off"],
    defaultNeeds: ["Access to your accounting software (QuickBooks, Xero or others)", "Bank and card feeds or statements", "Your review checklist or close calendar"],
    services: [
      { slug: "international-bookkeeping", name: "Bookkeeping", summary: "Monthly bookkeeping in your accounting software, ready for your review.", popular: true },
      { name: "Accounts Payable", summary: "Bill entry, approvals tracking and payment scheduling." },
      { name: "Accounts Receivable", summary: "Invoicing, receipt matching and ageing reports." },
      { name: "Bank Reconciliation", summary: "Bank and credit card accounts reconciled every month." },
      { name: "Payroll Support", summary: "Payroll entries and reconciliations in your payroll and accounting systems." },
      { name: "Financial Reporting", summary: "Monthly and quarterly financial statements prepared for your review." },
      { name: "Month-End Closing", summary: "Close checklists, accruals, reconciliations and review-ready workpapers." },
      { name: "Management Reporting", summary: "Management packs with KPIs and commentary." },
      { name: "Virtual Finance Teams", summary: "A dedicated offshore team working your hours and your process." },
      { name: "Accounting Outsourcing", summary: "End-to-end accounting process outsourcing for firms and businesses." },
      { name: "QuickBooks Services", summary: "Setup, clean-up and monthly bookkeeping in QuickBooks Online and Desktop." },
      { name: "Xero Services", summary: "Setup, clean-up and monthly bookkeeping in Xero." },
      { name: "Zoho Books Services", summary: "Bookkeeping and setup in Zoho Books." },
      { name: "TallyPrime Services", summary: "Accounting and migration in TallyPrime." },
      { name: "Sage Services", summary: "Bookkeeping in Sage accounting products." },
      { name: "NetSuite Services", summary: "Accounting support inside NetSuite." },
      { name: "Odoo Services", summary: "Accounting setup and support in Odoo." },
    ],
  },
  {
    slug: "technology-software",
    name: "Technology and Software",
    short: "Technology",
    summary: "Websites, web applications and business software, built in phases and supported after launch.",
    defaultProcess: ["Requirements workshop", "Fixed-scope proposal with timeline and stack", "Build in short phases with demos", "Launch, training and maintenance plan"],
    defaultNeeds: ["Your goals and must-have features", "Brand assets and content", "Access to existing systems you want connected"],
    services: [
      { name: "Business Website Development", summary: "Fast, mobile-first websites that bring in enquiries.", popular: true },
      { name: "Corporate Website Development", summary: "Multi-page corporate sites with CMS and SEO foundations." },
      { name: "E-commerce Websites", summary: "Online stores with payments, inventory and GST-ready invoices." },
      { name: "Custom Web Applications", summary: "Web apps built around your workflow." },
      { name: "CRM", slug: "crm-development", summary: "Lead, customer and pipeline management tailored to your sales process." },
      { name: "ERP", slug: "erp-development", summary: "Operations, inventory and finance in one system." },
      { name: "Billing Software", slug: "billing-software-development", summary: "Custom billing and invoicing systems." },
      { name: "Accounting Software", slug: "accounting-software-development", summary: "Accounting tools built for your business model." },
      { name: "Inventory Software", summary: "Stock, warehouses and reorder alerts." },
      { name: "HRMS", summary: "Employee records, attendance and leave." },
      { name: "Payroll Software", summary: "Payroll processing with statutory deductions." },
      { name: "SaaS Development", summary: "Multi-tenant software products, from first version to scale." },
      { name: "Client Portals", summary: "Secure portals where your customers track work and share documents." },
      { name: "Admin Portals", summary: "Back-office dashboards for your team." },
      { name: "API Integration", summary: "Connect payment gateways, accounting software and other systems." },
      { name: "Website Maintenance", summary: "Updates, backups, security patches and small changes every month." },
    ],
  },
  {
    slug: "branding-printing",
    name: "Branding and Printing",
    short: "Branding & Printing",
    summary: "Brand identity, marketing design and print production, quoted per job.",
    defaultProcess: ["Brief and references", "First concepts", "Two rounds of revisions", "Final files, or print production and delivery"],
    defaultNeeds: ["Your brief and any existing brand files", "Quantities, sizes and delivery location for print"],
    services: [
      { name: "Brand Identity", summary: "Logo, colours, typography and guidelines as one system." },
      { name: "Logo Design", summary: "A distinctive logo delivered in every format you need.", popular: true },
      { name: "Business Cards", summary: "Card design and printing." },
      { name: "Letterheads", summary: "Letterhead design and printing." },
      { name: "Brochures", summary: "Brochure design and print." },
      { name: "Flyers", summary: "Flyers for campaigns and events." },
      { name: "Packaging Design", summary: "Packaging that works on the shelf and in production." },
      { name: "Product Catalogues", summary: "Catalogues for print and digital use." },
      { name: "Banners", summary: "Banners and large-format print." },
      { name: "Standees", summary: "Roll-up and standee designs." },
      { name: "Social Media Graphics", summary: "Post and ad creatives in your brand style." },
      { name: "Company Profiles", summary: "Company profile documents and presentations." },
      { name: "Corporate Merchandise", summary: "Branded merchandise for teams and clients." },
      { name: "Print Production Services", summary: "Managed printing with proofing and delivery." },
    ],
  },
  {
    slug: "artificial-intelligence",
    name: "Artificial Intelligence",
    short: "AI & Automation",
    summary: "AI assistants and automations that keep a person in the loop for anything sensitive.",
    defaultProcess: ["Map the workflow and its risks", "Prototype on real examples", "Add approvals, logging and limits", "Launch and measure"],
    defaultNeeds: ["Examples of the work to automate", "Access to the systems involved", "Who approves sensitive actions"],
    services: [
      { name: "AI Agentic Websites", summary: "Websites with an assistant that answers questions and captures leads." },
      { name: "Business AI Assistants", summary: "Assistants trained on your own documents and processes." },
      { name: "Customer Support AI", summary: "First-line support with handover to your team." },
      { name: "Lead Generation AI", summary: "Qualify and route enquiries automatically." },
      { name: "WhatsApp Automation", summary: "Automated WhatsApp messages and replies through official APIs." },
      { name: "AI Document Processing", summary: "Extract data from invoices, statements and forms for review." },
      { name: "Accounting Automation", summary: "Automate repetitive bookkeeping steps with review built in." },
      { name: "Business Workflow Automation", summary: "Connect tools and remove manual hand-offs." },
      { name: "AI API Integration", summary: "Add AI features to your existing software." },
    ],
  },
  {
    slug: "business-software",
    name: "Business Software",
    short: "Business Software",
    summary: "NexCore's own software products, in development on the same platform as this website.",
    defaultProcess: ["Tell us what you need", "Early-access onboarding when the product opens"],
    defaultNeeds: ["Your business details", "How you work today"],
    services: [
      { name: "NexCore Billing", summary: "GST invoicing, purchases, inventory and double-entry books. In development." },
      { name: "NexCore CRM", summary: "Leads, pipeline and follow-ups. In development." },
      { name: "NexCore Accounting", summary: "Ledgers, trial balance and financial reports. In development." },
      { name: "NexCore Client Portal", summary: "Services, documents, deadlines and invoices for clients. In development." },
      { name: "CORE AI Platform", summary: "NexCore's business assistant. Currently in demo mode." },
    ],
  },
];

/** Flattened, slugged list, used by the seed script and the static fallback. */
export function allServices() {
  return DIVISIONS.flatMap((d, di) =>
    d.services.map((s, si) => ({
      ...s,
      slug: s.slug ?? slugify(s.name),
      division: d.slug,
      divisionName: d.name,
      order: di * 100 + si,
      documents: s.documents ?? d.defaultNeeds,
      documentsAreDefault: !s.documents,
      process: s.process ?? d.defaultProcess,
      faqs: s.faqs ?? [],
      popular: !!s.popular,
      regulated: !!s.regulated,
    })),
  );
}

export const COUNTRY_PAGES = [
  { slug: "india", name: "India", status: "available", body: "The full catalogue: company and LLP formation, GST, income tax, ROC compliance, licences, accounting, technology and branding." },
  { slug: "usa", name: "United States", status: "available", body: "Offshore bookkeeping, reconciliations, AP and AR, month-end close and reporting for CPA firms and businesses, in QuickBooks and Xero. NexCore is not a US CPA firm and does not sign returns or audit opinions." },
  { slug: "uae", name: "United Arab Emirates", status: "not-confirmed", body: "UAE bookkeeping, VAT and corporate tax support depend on local authorisation and are not confirmed yet. Talk to us before relying on them." },
  { slug: "uk", name: "United Kingdom", status: "not-confirmed", body: "UK bookkeeping and VAT support is not confirmed yet. Talk to us before relying on it." },
  { slug: "canada", name: "Canada", status: "not-confirmed", body: "Canadian accounting support is not confirmed yet. Talk to us before relying on it." },
  { slug: "australia", name: "Australia", status: "not-confirmed", body: "Australian bookkeeping and BAS preparation support is not confirmed yet. Talk to us before relying on it." },
] as const;
