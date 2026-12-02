/**
 * Indian service catalogue for transparent pricing (seed). Administrators add, edit and
 * archive services in the database; this file is the starting set loaded by `npm run seed`.
 * Descriptions are NexCore's own. Scope and timelines are defaults for the team to review.
 */
import type { Category, FieldDef, PricedService, ThirdPartyCharge } from "@/features/pricing/lib/types";
import { INDIAN_STATES } from "./sources";

export const CATEGORIES: Record<Category, { name: string; short: string }> = {
  A: { name: "Company incorporation", short: "Incorporation" },
  B: { name: "MCA / ROC compliance", short: "ROC compliance" },
  C: { name: "GST", short: "GST" },
  D: { name: "Income tax and TDS", short: "Income tax" },
  E: { name: "Business registrations", short: "Registrations" },
  F: { name: "Intellectual property", short: "IP" },
  G: { name: "Certifications and other licences", short: "Certifications" },
  H: { name: "Accounting and business services", short: "Accounting" },
};

// ---------- calculator fields ----------
const F = {
  state: { name: "state", label: "State", kind: "select", options: INDIAN_STATES.map((s) => ({ value: s, label: s })), required: true } as FieldDef,
  authorisedCapital: { name: "authorisedCapital", label: "Authorised capital", kind: "number", min: 0, step: 10000, default: 100000, unit: "₹" } as FieldDef,
  paidUp: { name: "paidUpCapital", label: "Paid-up capital", kind: "number", min: 0, step: 10000, default: 100000, unit: "₹", help: "Recorded for the quote; not used in the government fee." } as FieldDef,
  directors: (d: number) => ({ name: "directors", label: "Number of directors", kind: "number", min: 1, max: 15, default: d }) as FieldDef,
  partners: { name: "directors", label: "Number of designated partners", kind: "number", min: 2, max: 20, default: 2 } as FieldDef,
  dsc: { name: "tp_dsc", label: "Digital signatures (DSC) needed", kind: "toggle", default: true, help: "Leave off if every director already has a valid Class 3 DSC." } as FieldDef,
  nominalCapital: { name: "nominalCapital", label: "Nominal (authorised) share capital", kind: "number", min: 0, step: 10000, default: 100000, unit: "₹" } as FieldDef,
  daysLate: { name: "daysLate", label: "Days after the due date", kind: "number", min: 0, max: 3650, default: 0, help: "0 if filing on time." } as FieldDef,
  contribution: { name: "contribution", label: "Total partner contribution", kind: "number", min: 0, step: 10000, default: 100000, unit: "₹" } as FieldDef,
  kycTiming: { name: "timing", label: "Filing", kind: "select", default: "ontime", options: [
    { value: "ontime", label: "Within the due date" }, { value: "late", label: "After the due date / DIN reactivation" }, { value: "change", label: "Update of KYC details" }] } as FieldDef,
  tmApplicant: { name: "applicantType", label: "Applicant", kind: "select", default: "special", options: [
    { value: "special", label: "Individual, startup or small enterprise" }, { value: "other", label: "Company, LLP, firm or other" }] } as FieldDef,
  ipApplicant: { name: "applicantType", label: "Applicant", kind: "select", default: "special", options: [
    { value: "special", label: "Natural person, startup or small entity" }, { value: "other", label: "Other applicant" }] } as FieldDef,
  filingMode: { name: "filingMode", label: "Filing", kind: "select", default: "e", options: [{ value: "e", label: "E-filing" }, { value: "physical", label: "Physical filing" }] } as FieldDef,
  classes: { name: "classes", label: "Number of classes", kind: "number", min: 1, max: 45, default: 1 } as FieldDef,
  applications: { name: "applications", label: "Number of applications", kind: "number", min: 1, max: 20, default: 1 } as FieldDef,
  officialSearch: { name: "officialSearch", label: "Add an official search certificate (TM-C)", kind: "toggle", default: false } as FieldDef,
  fssaiLicence: { name: "licence", label: "Licence category", kind: "select", default: "registration", options: [
    { value: "registration", label: "Basic registration" }, { value: "state", label: "State licence" }, { value: "central", label: "Central licence" }] } as FieldDef,
  fssaiStateBand: { name: "stateBand", label: "State licence fee band (by kind of business)", kind: "select", default: "unsure", options: [
    { value: "2000", label: "₹2,000 per year" }, { value: "3000", label: "₹3,000 per year" }, { value: "5000", label: "₹5,000 per year" }, { value: "unsure", label: "Not sure yet" }],
    help: "FoSCoS sets the band by your kind of business and scale. Only used for State licences." } as FieldDef,
  fssaiCentralBand: { name: "centralBand", label: "Central licence fee band", kind: "select", default: "7500", options: [
    { value: "7500", label: "₹7,500 per year" }, { value: "2000", label: "₹2,000 per year (railway / departmental canteens)" }], help: "Only used for Central licences." } as FieldDef,
  fssaiActivity: { name: "activity", label: "Business activity", kind: "select", default: "retail", options: [
    { value: "retail", label: "Retail / restaurant / food service" }, { value: "manufacturing", label: "Manufacturing / processing" }, { value: "storage", label: "Storage / wholesale / distribution" },
    { value: "ecommerce", label: "E-commerce" }, { value: "import", label: "Import / export" }], help: "Recorded for the quote; the fee band above decides the amount." } as FieldDef,
  years: { name: "years", label: "Validity paid for", kind: "number", min: 1, max: 5, default: 1, unit: "years" } as FieldDef,
  workType: { name: "workType", label: "Type of work", kind: "select", default: "literary", options: [
    { value: "literary", label: "Literary, dramatic, musical or artistic (incl. software)" }, { value: "artistic-goods", label: "Artistic work used on goods or services (e.g. a logo)" },
    { value: "film", label: "Cinematograph film" }, { value: "sound", label: "Sound recording" }] } as FieldDef,
  works: { name: "works", label: "Number of works", kind: "number", min: 1, max: 50, default: 1 } as FieldDef,
};

const DSC: ThirdPartyCharge = { key: "dsc", label: "Class 3 digital signature (DSC)", amount: null, perField: "directors", optional: true, note: "Issued by a licensed certifying authority; quoted separately." };

// ---------- defaults per category ----------
const SCOPE: Record<Category, string[]> = {
  A: ["Name check and filing on the MCA or state portal", "Drafting the standard incorporation documents", "Responding to routine queries on this application", "Sending you the certificate and registration numbers"],
  B: ["Preparing the form from your records", "Board resolution in the standard format, where needed", "Filing on the MCA portal for one company and one period", "Sending you the challan and acknowledgement"],
  C: ["Preparing the application or return from your data", "Filing on the GST portal for one GSTIN and one period", "Sending you the acknowledgement"],
  D: ["Preparing the return or application from your documents", "Filing on the Income Tax / TRACES portal for one assessee and one period", "Sending you the acknowledgement"],
  E: ["Eligibility check and document checklist", "Filing the application on the official portal", "Responding to routine queries on this application", "Sending you the certificate or registration number"],
  F: ["Preparing and filing the application on the official portal", "Classification or work-type advice for this application", "Sending you the filing receipt and application number"],
  G: ["Eligibility check and document checklist", "Preparing and filing the application", "Coordinating with the authority or certification body"],
  H: ["Scope agreed in the package schedule", "Monthly or agreed reporting", "A named accountant"],
};
const EXCLUDES = [
  "Government fees (shown separately at actuals)",
  "Third-party charges such as DSC, stamp paper or certification-body fees",
  "Replies to notices, objections, hearings and appeals (separate services)",
  "Penalties, interest and tax payable",
];
const DOCS: Record<Category, string[]> = {
  A: ["PAN and Aadhaar of every director or partner", "Passport-size photograph", "Proof of registered office address and owner's NOC", "Recent utility bill for the office"],
  B: ["Company login or CIN", "Financial statements or board approvals for this filing", "Director DSC"],
  C: ["GSTIN login (for returns)", "Sales and purchase data for the period", "Bank statement where needed"],
  D: ["PAN", "Form 16 / 26AS / AIS", "Bank statements and investment proofs", "Books of account (for business returns)"],
  E: ["PAN of the business and owner", "Address proof of the premises", "Business constitution document (deed, certificate)", "Bank account details"],
  F: ["Applicant details and address", "The mark, work or design", "Udyam or DPIIT certificate for concessional fees", "Signed power of attorney"],
  G: ["Entity registration documents", "Address and identity proofs", "Activity-specific documents listed in your checklist"],
  H: ["Access to your accounting software or records", "Bank statements", "Sales and purchase invoices"],
};
const TIMELINE = "Processing time is set by the authority. We share it in your quotation and update you at each stage.";

type S = Omit<PricedService, "scope" | "excludes" | "documents" | "timeline" | "pricing" | "billing" | "applicants" | "stateSpecific"> &
  Partial<Pick<PricedService, "scope" | "excludes" | "documents" | "timeline" | "pricing" | "billing" | "applicants" | "stateSpecific">>;

function svc(s: S): PricedService {
  return {
    pricing: "standard", billing: "one-time", applicants: ["business"], stateSpecific: false,
    professionalFeeKey: s.pricing === "custom_quote" || s.pricing === "package" ? undefined : "in-standard",
    scope: SCOPE[s.category], excludes: EXCLUDES, documents: DOCS[s.category], timeline: TIMELINE,
    ...s,
  };
}

const MCA = "Ministry of Corporate Affairs", GSTA = "GST Network / CBIC", ITD = "Income Tax Department";
const company = (slug: string, name: string, summary: string, directors: number, applicants: PricedService["applicants"] = ["business"]) => svc({
  slug, name, category: "A", authority: MCA, portalKey: "mca", applicants, stateSpecific: true, summary,
  fees: ["mca-name-reservation", "mca-incorporation", "stamp-duty-incorporation"], thirdParty: [DSC],
  fields: [F.state, F.authorisedCapital, F.paidUp, F.directors(directors), F.dsc],
});
const rocForm = (slug: string, name: string, summary: string, late: "annual" | "other" | "none" = "other", period?: string) => svc({
  slug, name, category: "B", authority: MCA, portalKey: "mca", summary, billing: period ? "recurring" : "one-time", period,
  fees: ["mca-form-normal", ...(late === "annual" ? ["mca-annual-late"] : late === "other" ? ["mca-other-late"] : [])],
  fields: [F.nominalCapital, ...(late === "none" ? [] : [F.daysLate])],
});
const gstReturn = (slug: string, name: string, summary: string, period: string) => svc({
  slug, name, category: "C", authority: GSTA, portalKey: "gst", summary, billing: "recurring", period,
  fees: ["gst-return", "gst-late-fee"], fields: [F.daysLate],
});
const gstApp = (slug: string, name: string, summary: string) => svc({ slug, name, category: "C", authority: GSTA, portalKey: "gst", summary, fees: ["gst-application"] });
const itr = (slug: string, name: string, summary: string, applicants: PricedService["applicants"]) => svc({
  slug, name, category: "D", authority: ITD, portalKey: "itd", summary, applicants, billing: "recurring", period: "per year",
  fees: ["itr-filing", "itr-late-fee"], fields: [F.daysLate],
});
const advisory = (slug: string, name: string, category: Category, summary: string, pricing: PricedService["pricing"] = "standard", extra: Partial<PricedService> = {}) =>
  svc({ slug, name, category, authority: "No government filing", portalKey: "none", summary, pricing, fees: [], noGovernmentFiling: true, ...extra });
const unknownFee = (slug: string, name: string, category: Category, authority: string, portalKey: string, fee: string, summary: string, extra: Partial<PricedService> = {}) =>
  svc({ slug, name, category, authority, portalKey, summary, fees: [fee], ...extra });
const accounting = (slug: string, name: string, summary: string) =>
  advisory(slug, name, "H", summary, "package", { billing: "recurring", period: "monthly", applicants: ["business", "ngo"] });

export const PRICED_SERVICES: PricedService[] = [
  // A. Company incorporation
  company("private-limited-company", "Private limited company registration", "Incorporate a private limited company through SPICe+, with PAN, TAN and the standard MoA and AoA.", 2),
  company("one-person-company", "One person company (OPC) registration", "Incorporate a one person company with a nominee, through SPICe+.", 1),
  svc({ slug: "llp-registration", name: "LLP registration", category: "A", authority: MCA, portalKey: "mca", stateSpecific: true,
    summary: "Register a limited liability partnership through FiLLiP and file the LLP agreement.",
    fees: ["llp-name-reservation", "llp-fillip", "llp-form3", "stamp-duty-llp"], thirdParty: [DSC], fields: [F.state, F.contribution, F.partners, F.dsc] }),
  company("section-8-company", "Section 8 company registration", "Incorporate a not-for-profit Section 8 company with its licence in one SPICe+ application.", 2, ["ngo"]),
  company("public-limited-company", "Public limited company registration", "Incorporate a public limited company with at least three directors and seven members.", 3),
  company("producer-company", "Producer company registration", "Incorporate a producer company for farmers or primary producers.", 5),
  company("nidhi-company", "Nidhi company registration", "Incorporate a Nidhi company; NDH filings that follow are quoted separately.", 3),
  unknownFee("partnership-firm", "Partnership firm registration", "A", "State Registrar of Firms", "state", "firm-registration",
    "Draft the partnership deed and register the firm with the state Registrar of Firms.", { stateSpecific: true, fields: [F.state] }),
  unknownFee("sole-proprietorship-setup", "Sole proprietorship setup", "A", "Several authorities", "state", "depends-on-registrations",
    "Set up a proprietorship with the registrations it needs, such as GST, Udyam and Shops and Establishment.", { applicants: ["individual"] }),
  unknownFee("foreign-company-registration", "Foreign company registration", "A", MCA, "mca", "mca-fc",
    "Register the Indian place of business of a foreign company with the MCA.", { pricing: "custom_quote" }),
  svc({ slug: "company-name-change", name: "Company name change", category: "A", authority: MCA, portalKey: "mca",
    summary: "Reserve the new name, pass the resolutions and file the name change.", fees: ["mca-name-reservation", "mca-inc24"] }),
  svc({ slug: "registered-office-change", name: "Registered office change", category: "A", authority: MCA, portalKey: "mca",
    summary: "Move the registered office within the city, state or across states, with the filings each move needs.", fees: ["mca-form-normal"], fields: [F.nominalCapital] }),
  svc({ slug: "authorised-capital-increase", name: "Increase in authorised capital", category: "A", authority: MCA, portalKey: "mca", stateSpecific: true,
    summary: "Pass the resolutions and file SH-7 to increase authorised capital.", fees: ["mca-sh7", "stamp-duty-capital"], fields: [F.state] }),
  rocForm("share-allotment", "Share allotment (PAS-3)", "Allot shares and file the return of allotment."),
  rocForm("director-appointment", "Director appointment (DIR-12)", "Appoint a director and file DIR-12."),
  rocForm("director-resignation", "Director resignation (DIR-12)", "Record a director's resignation and file DIR-12."),
  unknownFee("company-strike-off", "Company strike-off (STK-2)", "A", MCA, "mca", "mca-stk2", "Close a company that has no business through a strike-off application."),
  unknownFee("llp-closure", "LLP closure (Form 24)", "A", MCA, "mca", "llp-closure", "Close an LLP that has no business through Form 24."),

  // B. MCA / ROC compliance
  rocForm("inc-20a", "INC-20A (commencement of business)", "Declare commencement of business after incorporation."),
  rocForm("adt-1", "ADT-1 (auditor appointment)", "File the appointment of the statutory auditor."),
  rocForm("aoc-4", "AOC-4 (financial statements)", "File the company's financial statements for the year.", "annual", "per year"),
  rocForm("mgt-7", "MGT-7 (annual return)", "File the company's annual return.", "annual", "per year"),
  rocForm("mgt-7a", "MGT-7A (annual return, OPC and small companies)", "File the abridged annual return for OPCs and small companies.", "annual", "per year"),
  svc({ slug: "dir-3-kyc", name: "DIR-3 KYC", category: "B", authority: MCA, portalKey: "mca", applicants: ["individual", "business"], billing: "recurring", period: "per filing",
    summary: "File a director's KYC with the MCA by the due date.", fees: ["dir3-kyc"], fields: [F.kycTiming] }),
  rocForm("dir-12", "DIR-12 (change in directors)", "File any appointment, change in designation or cessation of a director."),
  rocForm("pas-3", "PAS-3 (return of allotment)", "File the return of allotment within the due date."),
  rocForm("dpt-3", "DPT-3 (return of deposits)", "File the return of deposits and outstanding loans.", "other", "per year"),
  unknownFee("msme-1", "MSME-1 (dues to MSMEs)", "B", MCA, "mca", "mca-msme1", "Report amounts due to micro and small enterprises.", { billing: "recurring", period: "half-yearly" }),
  unknownFee("chg-1", "CHG-1 (charge registration)", "B", MCA, "mca", "mca-chg", "Register, modify or satisfy a charge on company assets."),
  unknownFee("other-mca-forms", "Other MCA forms", "B", MCA, "mca", "mca-other-form", "Any other MCA filing, mapped to the current form and instructions.", { pricing: "custom_quote" }),
  svc({ slug: "director-kyc-web", name: "Director KYC (DIR-3 KYC Web)", category: "B", authority: MCA, portalKey: "mca", applicants: ["individual"],
    summary: "Confirm or update a director's KYC through the web form.", fees: ["dir3-kyc"], fields: [F.kycTiming] }),
  advisory("annual-roc-compliance", "Annual ROC compliance", "B", "Your company's yearly MCA filings, minutes and registers as one package.", "package", { billing: "recurring", period: "per year" }),
  rocForm("auditor-appointment", "Auditor appointment assistance", "Board and AGM resolutions with ADT-1 for the auditor's appointment."),
  unknownFee("share-certificates", "Share certificate preparation", "B", "State government", "state", "stamp-duty-share-certificate",
    "Prepare share certificates; stamp duty depends on the state.", { stateSpecific: true, fields: [F.state] }),
  advisory("board-resolutions", "Board resolutions", "B", "Draft board and shareholder resolutions for a decision you need recorded."),
  advisory("statutory-registers", "Statutory registers", "B", "Set up or update the registers the Companies Act requires."),
  advisory("secretarial-compliance", "Secretarial compliance", "B", "Ongoing secretarial work: meetings, minutes, registers and filings calendar.", "package", { billing: "recurring", period: "monthly" }),

  // C. GST
  svc({ slug: "gst-registration", name: "GST registration", category: "C", authority: GSTA, portalKey: "gst", applicants: ["individual", "business", "ngo"],
    summary: "Apply for a GSTIN on the GST portal, including Aadhaar authentication.", fees: ["gst-registration"],
    documents: ["PAN of the business and owners", "Aadhaar of the proprietor, partners or directors", "Photograph", "Proof of principal place of business", "Bank account proof", "Constitution document (deed, certificate)"] }),
  gstApp("gst-amendment", "GST amendment", "Change core or non-core details of your GST registration."),
  gstApp("gst-cancellation", "GST cancellation", "Apply to cancel a GST registration and plan the final return."),
  gstApp("gst-revocation", "GST revocation", "Apply to revoke a cancellation of GST registration."),
  gstReturn("gstr-1", "GSTR-1 (outward supplies)", "Report your sales invoices for the period.", "per month or quarter"),
  gstReturn("gstr-3b", "GSTR-3B (summary return)", "File the summary return and work out the tax to pay.", "per month or quarter"),
  gstReturn("gstr-9", "GSTR-9 (annual return)", "File the GST annual return.", "per year"),
  gstReturn("gstr-9c", "GSTR-9C (reconciliation statement)", "Reconcile books with GST returns and file the statement.", "per year"),
  gstReturn("gstr-4", "GSTR-4 (composition taxpayers)", "File the annual return for a composition taxpayer.", "per year"),
  gstReturn("gstr-other", "GSTR-5, 5A, 6, 7 and 8", "Returns for non-residents, OIDAR, input service distributors, TDS and TCS deductors.", "per period"),
  gstApp("gst-lut", "GST LUT", "File the letter of undertaking to export without paying IGST."),
  gstApp("gst-refund", "GST refund", "Prepare and file a refund application with its statements."),
  svc({ slug: "e-way-bill", name: "E-way bill", category: "C", authority: GSTA, portalKey: "gst", summary: "Set up e-way bill access and generate bills for your consignments.", fees: ["eway-einvoice"], billing: "recurring", period: "monthly" }),
  svc({ slug: "e-invoicing", name: "E-invoicing", category: "C", authority: GSTA, portalKey: "gst", summary: "Set up e-invoicing on the IRP and generate IRNs for your invoices.", fees: ["eway-einvoice"] }),
  advisory("gst-reconciliation", "GST reconciliation", "C", "Match your books with GSTR-2B and GSTR-1 and list what to correct.", "standard", { billing: "recurring", period: "per period" }),
  advisory("gst-notice-reply", "GST notice reply", "C", "Read the notice, collect evidence and file a reply.", "custom_quote"),
  unknownFee("gst-appeal", "GST appeal", "C", GSTA, "gst", "gst-appeal", "Prepare and file a first appeal against a GST order.", { pricing: "custom_quote" }),

  // D. Income tax and TDS
  itr("itr-individual", "Individual income tax return", "File an ITR for salary, house property, capital gains or other income.", ["individual"]),
  itr("itr-business", "Business or professional ITR", "File an ITR for a proprietor or professional, with books or presumptive income.", ["individual", "business"]),
  itr("itr-company", "Company ITR", "File the income tax return of a company.", ["business"]),
  itr("itr-llp", "LLP / firm ITR", "File the income tax return of an LLP or partnership firm.", ["business"]),
  svc({ slug: "tds-return", name: "TDS return", category: "D", authority: ITD, portalKey: "itd", summary: "Prepare and file quarterly TDS returns.", billing: "recurring", period: "per quarter",
    fees: ["tds-return", "tds-late-fee"], fields: [F.daysLate] }),
  svc({ slug: "tcs-return", name: "TCS return", category: "D", authority: ITD, portalKey: "itd", summary: "Prepare and file quarterly TCS returns.", billing: "recurring", period: "per quarter",
    fees: ["tds-return", "tds-late-fee"], fields: [F.daysLate] }),
  svc({ slug: "tan-registration", name: "TAN registration", category: "D", authority: "Protean eGov for the Income Tax Department", portalKey: "protean", applicants: ["individual", "business", "ngo"],
    summary: "Apply for a TAN so you can deduct and deposit tax at source.", fees: ["tan"], documents: ["PAN of the deductor", "Address and contact details", "Authorised signatory details"] }),
  advisory("form-15ca-15cb", "Form 15CA / 15CB assistance", "D", "Prepare 15CA and arrange the CA certificate in 15CB for foreign remittances."),
  advisory("advance-tax", "Advance tax computation", "D", "Estimate tax for the year and plan the instalments.", "standard", { applicants: ["individual", "business"] }),
  advisory("income-tax-notice-reply", "Income tax notice reply", "D", "Read the notice, collect evidence and file a response.", "custom_quote", { applicants: ["individual", "business"] }),
  unknownFee("income-tax-appeal", "Income tax appeal", "D", ITD, "itd", "it-appeal", "Prepare and file an appeal before the CIT(A).", { pricing: "custom_quote", applicants: ["individual", "business"] }),
  advisory("tax-audit-support", "Tax audit support", "D", "Prepare books and schedules for your tax auditor.", "custom_quote"),
  advisory("tax-planning", "Tax planning", "D", "Review your income and structure and plan tax for the year.", "custom_quote", { applicants: ["individual", "business"] }),
  svc({ slug: "form-26qb", name: "Form 26QB and similar TDS statements", category: "D", authority: ITD, portalKey: "itd", applicants: ["individual"],
    summary: "File TDS on property purchase (26QB) and similar statements.", fees: ["tds-return", "tds-late-fee"], fields: [F.daysLate] }),

  // E. Business registrations
  svc({ slug: "udyam-registration", name: "MSME / Udyam registration", category: "E", authority: "Ministry of MSME", portalKey: "udyam", applicants: ["individual", "business"],
    summary: "Register your enterprise on the Udyam portal using Aadhaar and PAN.", fees: ["udyam"], documents: ["Aadhaar of the owner or authorised signatory", "PAN of the business", "Bank account details", "Activity (NIC code) and investment details"] }),
  svc({ slug: "startup-india-dpiit", name: "Startup India / DPIIT recognition", category: "E", authority: "DPIIT", portalKey: "startupindia",
    summary: "Apply for DPIIT recognition with a clear description of your innovation.", fees: ["dpiit"] }),
  svc({ slug: "iec-registration", name: "Import Export Code (IEC)", category: "E", authority: "DGFT", portalKey: "dgft", applicants: ["individual", "business"],
    summary: "Apply for an IEC on the DGFT portal.", fees: ["iec"], documents: ["PAN of the business", "Address proof of the business", "Cancelled cheque or bank certificate", "Aadhaar of the applicant"] }),
  svc({ slug: "fssai-registration", name: "FSSAI registration or licence", category: "E", authority: "FSSAI", portalKey: "fssai", applicants: ["individual", "business"],
    summary: "Get the right FSSAI registration or licence for your kind of food business on FoSCoS.", fees: ["fssai"],
    fields: [F.fssaiLicence, F.fssaiStateBand, F.fssaiCentralBand, F.fssaiActivity, F.years],
    documents: ["Photo ID of the food business operator", "Proof of premises", "List of food products", "Food safety management plan (licences)", "NOC from the local body where required"] }),
  unknownFee("shops-establishment", "Shops and Establishment registration", "E", "State labour department", "state", "shops-establishment",
    "Register your shop or office under your state's Shops and Establishments Act.", { stateSpecific: true, fields: [F.state] }),
  unknownFee("professional-tax", "Professional tax registration", "E", "State tax department", "state", "professional-tax",
    "Register for professional tax in states that levy it (enrolment and registration).", { stateSpecific: true, fields: [F.state] }),
  unknownFee("trade-licence", "Trade licence", "E", "Municipal corporation", "municipal", "trade-licence", "Apply for a trade licence from your local body.", { stateSpecific: true, fields: [F.state] }),
  svc({ slug: "pf-registration", name: "PF registration", category: "E", authority: "EPFO", portalKey: "epfo", summary: "Register your establishment with the EPFO.", fees: ["epfo"] }),
  svc({ slug: "esic-registration", name: "ESIC registration", category: "E", authority: "ESIC", portalKey: "esic", summary: "Register as an employer with ESIC.", fees: ["esic"] }),
  unknownFee("rera-registration", "RERA registration", "E", "State RERA authority", "state", "rera", "Register a project or an agent with your state RERA.", { stateSpecific: true, fields: [F.state], pricing: "custom_quote" }),
  unknownFee("legal-metrology", "Legal Metrology registration", "E", "Legal Metrology department", "state", "legal-metrology", "Register as a packer or importer of pre-packaged goods.", { stateSpecific: true, fields: [F.state] }),
  advisory("import-export-registrations", "Import / export registrations", "E", "Map and file the registrations your trade needs beyond the IEC.", "custom_quote"),
  unknownFee("icegate-registration", "ICEGATE registration", "E", "CBIC", "icegate", "icegate", "Register on ICEGATE for customs e-filing."),
  svc({ slug: "rcmc", name: "RCMC (export promotion council)", category: "E", authority: "Export promotion council", portalKey: "dgft", summary: "Get registration-cum-membership with the right export promotion council.",
    fees: [], noGovernmentFiling: true, pricing: "third_party", thirdParty: [{ key: "epc", label: "Export promotion council membership fee", amount: null, note: "Set by the council; quoted separately." }] }),
  svc({ slug: "lei-registration", name: "LEI (legal entity identifier)", category: "E", authority: "Authorised LEI issuer", portalKey: "private", summary: "Get an LEI from an authorised issuer for RBI-regulated transactions.",
    fees: [], noGovernmentFiling: true, pricing: "third_party", thirdParty: [{ key: "lei", label: "LEI issuer fee", amount: null, note: "Charged by the LEI issuing organisation; not a government fee." }] }),
  svc({ slug: "barcode-registration", name: "Barcode registration", category: "E", authority: "GS1 India", portalKey: "private", summary: "Register with GS1 India to get product barcodes.",
    fees: [], noGovernmentFiling: true, pricing: "third_party", thirdParty: [{ key: "gs1", label: "GS1 India membership fee", amount: null, note: "Charged by GS1 India; not a government fee." }] }),

  // F. Intellectual property
  svc({ slug: "trademark-search", name: "Trademark search", category: "F", authority: "IP India", portalKey: "ipindia", applicants: ["individual", "business"],
    summary: "Search the trade marks register for similar marks before you file.", fees: ["tm-public-search", "tm-search-certificate"], fields: [F.classes, F.filingMode, F.officialSearch] }),
  svc({ slug: "trademark-registration", name: "Trademark registration", category: "F", authority: "IP India", portalKey: "ipindia", applicants: ["individual", "business", "ngo"],
    summary: "File a trade mark application (TM-A) in the classes you need.", fees: ["tm-application"], fields: [F.tmApplicant, F.classes, F.filingMode],
    documents: ["Applicant name, address and nationality", "The mark (word or logo)", "Goods or services and date of first use", "Udyam or DPIIT certificate for the concessional fee", "Signed TM-48 power of attorney"] }),
  unknownFee("trademark-objection-reply", "Trademark objection reply", "F", "IP India", "ipindia", "tm-objection", "Reply to the examination report on your application.", { pricing: "custom_quote" }),
  svc({ slug: "trademark-renewal", name: "Trademark renewal", category: "F", authority: "IP India", portalKey: "ipindia", applicants: ["individual", "business"],
    summary: "Renew a registered trade mark for another ten years.", fees: ["tm-renewal"], fields: [F.classes, F.filingMode] }),
  unknownFee("trademark-assignment", "Trademark assignment", "F", "IP India", "ipindia", "tm-assignment", "Draft the assignment deed and record the new owner."),
  svc({ slug: "copyright-registration", name: "Copyright registration", category: "F", authority: "Copyright Office", portalKey: "copyright", applicants: ["individual", "business"],
    summary: "File Form XIV to register copyright in a work.", fees: ["copyright"], fields: [F.workType, F.works] }),
  svc({ slug: "patent-filing", name: "Patent filing support", category: "F", authority: "IP India", portalKey: "ipindia", applicants: ["individual", "business"],
    summary: "Coordinate a patent agent's drafting and file Form 1.", pricing: "custom_quote", fees: ["patent-form1"], fields: [F.ipApplicant, F.applications] }),
  svc({ slug: "design-registration", name: "Design registration", category: "F", authority: "IP India", portalKey: "ipindia", applicants: ["individual", "business"],
    summary: "Register the shape or ornamentation of a product.", fees: ["design-form1"], fields: [F.ipApplicant, F.applications] }),

  // G. Certifications and other licences
  svc({ slug: "iso-certification", name: "ISO certification assistance", category: "G", authority: "Accredited certification body", portalKey: "private",
    summary: "Prepare your documents for an ISO audit and coordinate with a certification body.", fees: [], noGovernmentFiling: true, pricing: "third_party",
    thirdParty: [{ key: "cb", label: "Certification body audit fee", amount: null, note: "Charged by the certification body; not a government fee." }] }),
  unknownFee("bis-certification", "BIS certification", "G", "Bureau of Indian Standards", "bis", "bis", "Apply for a BIS licence or registration for your product.", { pricing: "custom_quote" }),
  svc({ slug: "fssai-renewal", name: "FSSAI licence renewal or modification", category: "G", authority: "FSSAI", portalKey: "fssai", applicants: ["individual", "business"],
    summary: "Renew, modify or upgrade an FSSAI registration or licence.", fees: ["fssai"], fields: [F.fssaiLicence, F.fssaiStateBand, F.fssaiCentralBand, F.years] }),
  svc({ slug: "halal-certification", name: "Halal certification assistance", category: "G", authority: "Halal certification body", portalKey: "private",
    summary: "Prepare documents and coordinate with a halal certification body.", fees: [], noGovernmentFiling: true, pricing: "third_party",
    thirdParty: [{ key: "halal", label: "Certification body fee", amount: null, note: "Charged by the certification body; not a government fee." }] }),
  svc({ slug: "ngo-darpan", name: "NGO Darpan registration", category: "G", authority: "NITI Aayog", portalKey: "ngodarpan", applicants: ["ngo"], summary: "Register your NGO on the NGO Darpan portal.", fees: ["ngo-darpan"] }),
  svc({ slug: "12a-registration", name: "12A registration", category: "G", authority: ITD, portalKey: "itd", applicants: ["ngo"], summary: "Apply for registration under section 12A/12AB.", fees: ["itd-12a-80g"] }),
  svc({ slug: "80g-registration", name: "80G registration", category: "G", authority: ITD, portalKey: "itd", applicants: ["ngo"], summary: "Apply for approval under section 80G so donors can claim deductions.", fees: ["itd-12a-80g"] }),
  unknownFee("csr-1", "CSR-1 registration", "G", MCA, "mca", "mca-csr1", "Register an implementing agency to receive CSR funds.", { applicants: ["ngo"] }),
  unknownFee("trust-registration", "Trust registration", "G", "State registration department", "state", "trust-registration", "Draft and register a trust deed.", { applicants: ["ngo"], stateSpecific: true, fields: [F.state] }),
  unknownFee("society-registration", "Society registration", "G", "State Registrar of Societies", "state", "society-registration", "Register a society under your state's Societies Registration Act.", { applicants: ["ngo"], stateSpecific: true, fields: [F.state] }),
  advisory("section-8-compliance", "Section 8 NGO compliance", "G", "Yearly MCA, income tax and CSR compliance for a Section 8 company.", "package", { applicants: ["ngo"], billing: "recurring", period: "per year" }),

  // H. Accounting and business services (package schedule, not the ₹2,000 rule)
  accounting("monthly-bookkeeping", "Monthly bookkeeping", "Record every transaction and close the books each month."),
  accounting("annual-bookkeeping", "Annual bookkeeping", "Bring a year's books up to date and close them."),
  accounting("bank-reconciliation", "Bank reconciliation", "Match bank statements with your books and clear differences."),
  accounting("payroll", "Payroll", "Run monthly payroll with payslips, PF, ESIC and TDS figures."),
  accounting("financial-statements", "Financial statement preparation", "Prepare the balance sheet, P&L and notes for the year."),
  accounting("mis-reports", "MIS reports", "Monthly management reports on cash, margins and receivables."),
  accounting("accounts-payable", "Accounts payable", "Manage vendor bills, approvals and payment runs."),
  accounting("accounts-receivable", "Accounts receivable", "Raise invoices, follow up and reconcile collections."),
  accounting("virtual-accountant", "Virtual accountant", "A named accountant working on your books remotely."),
  accounting("tally", "Tally accounting", "Bookkeeping and reports in Tally."),
  accounting("zoho-books", "Zoho Books accounting", "Bookkeeping and reports in Zoho Books."),
  accounting("quickbooks", "QuickBooks accounting", "Bookkeeping and reports in QuickBooks."),
  accounting("xero", "Xero accounting", "Bookkeeping and reports in Xero."),
  accounting("sap-accounting-support", "SAP accounting support", "Support for accounting entries and reports in SAP."),
  accounting("accounting-migration", "Accounting migration", "Move your books from one system to another with opening balances checked."),
  accounting("accounting-automation", "Accounting automation", "Automate bank feeds, invoice capture and recurring entries."),
];

export const SERVICE_MAP: Record<string, PricedService> = Object.fromEntries(PRICED_SERVICES.map((s) => [s.slug, s]));
