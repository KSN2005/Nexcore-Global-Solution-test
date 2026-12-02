/**
 * Government fee components (seed). Amounts are paise.
 *
 * Status rules used in this file:
 * - verified: the amount was read on the official source shown in `evidenceUrl` on `lastVerified`.
 * - pending: the amount comes from secondary material and must be confirmed on the official
 *   source by an administrator before it is treated as verified.
 * - needs_review: read on an official source, but a later change has been reported.
 * - unknown: no reliable amount. Customers see "Government fee subject to official verification".
 * Nothing here was copied from a competitor's price list.
 */
import type { FeeComponent } from "@/features/pricing/lib/types";
import { EVIDENCE } from "./sources";

const V = "2026-11-19"; // date these amounts were read on the official sources

const unknown = (key: string, label: string, authority: string, portalKey: string, notes?: string, extra: Partial<FeeComponent> = {}): FeeComponent =>
  ({ key, label, authority, portalKey, rule: { type: "unknown" }, status: "unknown", notes, ...extra });

const pendingZero = (key: string, label: string, authority: string, portalKey: string, evidenceUrl: string, notes: string): FeeComponent =>
  ({ key, label, authority, portalKey, rule: { type: "zero" }, status: "pending", evidenceUrl, notes });

const TM_CAT = (special: number, other: number, specialP: number, otherP: number) => [
  { when: { applicantType: "special", filingMode: "e" }, amount: special },
  { when: { applicantType: "other", filingMode: "e" }, amount: other },
  { when: { applicantType: "special", filingMode: "physical" }, amount: specialP },
  { when: { applicantType: "other", filingMode: "physical" }, amount: otherP },
];

const MCA_SLAB = [
  { upTo: 99_999, amount: 20_000 },
  { upTo: 499_999, amount: 30_000 },
  { upTo: 2_499_999, amount: 40_000 },
  { upTo: 9_999_999, amount: 50_000 },
  { upTo: null, amount: 60_000 },
];

export const FEES: FeeComponent[] = [
  // ---------- MCA: companies ----------
  { key: "mca-incorporation", label: "MCA incorporation fee (SPICe+)", authority: "Ministry of Corporate Affairs", portalKey: "mca",
    rule: { type: "slab", field: "authorisedCapital", slabs: [{ upTo: 1_500_000, amount: 0 }, { upTo: null, amount: null }] },
    status: "verified", evidenceUrl: EVIDENCE.mcaZeroFee, lastVerified: V,
    reference: "Companies (Incorporation) Rules, 2014, rule 38(2), as amended by G.S.R. 180(E) dated 06.03.2019",
    notes: "Zero fee for authorised capital up to ₹15,00,000. Above that, the slab fee has not been verified yet." },
  { key: "mca-name-reservation", label: "Name reservation (SPICe+ Part A / RUN)", authority: "Ministry of Corporate Affairs", portalKey: "mca",
    rule: { type: "fixed", amount: 100_000 }, status: "pending", evidenceUrl: EVIDENCE.mca,
    notes: "₹1,000 per application as reported by secondary sources; confirm on the MCA fee schedule." },
  { key: "stamp-duty-incorporation", label: "State stamp duty on MoA and AoA", authority: "State government", portalKey: "state",
    rule: { type: "stateTable", field: "state", table: {} }, status: "unknown",
    notes: "Varies by state and authorised capital. Rates are entered by an administrator from each state's stamp schedule." },
  { key: "mca-form-normal", label: "MCA filing fee (by nominal share capital)", authority: "Ministry of Corporate Affairs", portalKey: "mca",
    rule: { type: "slab", field: "nominalCapital", slabs: MCA_SLAB }, status: "pending", evidenceUrl: EVIDENCE.mca,
    reference: "Companies (Registration Offices and Fees) Rules, 2014, Annexure, Table of fees",
    notes: "₹200 to ₹600 by nominal share capital, as reported by secondary sources; confirm on the MCA schedule." },
  { key: "mca-annual-late", label: "MCA additional fee for AOC-4 / MGT-7", authority: "Ministry of Corporate Affairs", portalKey: "mca",
    rule: { type: "lateFee", daysField: "daysLate", perDay: 10_000 }, status: "pending", evidenceUrl: EVIDENCE.mca, isAdditionalFee: true,
    includeWhen: { field: "daysLate", is: "positive" }, notes: "₹100 per day of delay, as reported by secondary sources." },
  unknown("mca-other-late", "MCA additional fee for delay", "Ministry of Corporate Affairs", "mca",
    "A multiple of the normal fee depending on the delay period; not yet verified.", { isAdditionalFee: true, includeWhen: { field: "daysLate", is: "positive" } }),
  { key: "dir3-kyc", label: "DIR-3 KYC fee", authority: "Ministry of Corporate Affairs", portalKey: "mca",
    rule: { type: "choice", field: "timing", options: { ontime: 0, late: 500_000, change: 50_000 } }, status: "pending", evidenceUrl: EVIDENCE.mca,
    reference: "Companies (Registration Offices and Fees) Amendment Rules, 2026, G.S.R. 300(E) dated 21.04.2026 (as reported)",
    notes: "Nil within the due date, ₹5,000 after the due date or for DIN reactivation, ₹500 for an update filing. Confirm on mca.gov.in." },
  unknown("mca-sh7", "SH-7 filing fee for increase in authorised capital", "Ministry of Corporate Affairs", "mca"),
  unknown("stamp-duty-capital", "State stamp duty on increase in authorised capital", "State government", "state"),
  unknown("stamp-duty-share-certificate", "State stamp duty on share certificates", "State government", "state"),
  unknown("mca-stk2", "STK-2 strike-off fee", "Ministry of Corporate Affairs", "mca"),
  unknown("mca-inc24", "INC-24 name change fee", "Ministry of Corporate Affairs", "mca"),
  unknown("mca-chg", "Charge registration fee (CHG-1)", "Ministry of Corporate Affairs", "mca"),
  unknown("mca-msme1", "MSME-1 filing fee", "Ministry of Corporate Affairs", "mca"),
  unknown("mca-csr1", "CSR-1 filing fee", "Ministry of Corporate Affairs", "mca"),
  unknown("mca-fc", "Foreign company registration fee (FC-1)", "Ministry of Corporate Affairs", "mca"),
  unknown("mca-other-form", "Form fee as per the MCA schedule", "Ministry of Corporate Affairs", "mca"),

  // ---------- MCA: LLP ----------
  unknown("llp-name-reservation", "RUN-LLP name reservation", "Ministry of Corporate Affairs", "mca",
    "Secondary sources disagree (₹200 vs ₹1,000); not shown until verified."),
  { key: "llp-fillip", label: "FiLLiP incorporation fee (by contribution)", authority: "Ministry of Corporate Affairs", portalKey: "mca",
    rule: { type: "slab", field: "contribution", slabs: [{ upTo: 100_000, amount: 50_000 }, { upTo: 500_000, amount: 200_000 }, { upTo: 1_000_000, amount: 400_000 }, { upTo: null, amount: null }] },
    status: "pending", evidenceUrl: EVIDENCE.mca, reference: "LLP Rules, 2009, Annexure A (as amended)",
    notes: "Bands above ₹10 lakh changed in 2022 and are not shown until verified." },
  { key: "llp-form3", label: "Form 3 (LLP agreement) filing fee", authority: "Ministry of Corporate Affairs", portalKey: "mca",
    rule: { type: "slab", field: "contribution", slabs: [{ upTo: 100_000, amount: 5_000 }, { upTo: 500_000, amount: 10_000 }, { upTo: 1_000_000, amount: 15_000 }, { upTo: null, amount: null }] },
    status: "pending", evidenceUrl: EVIDENCE.mca },
  { key: "llp-annual", label: "LLP Form 8 / Form 11 filing fee", authority: "Ministry of Corporate Affairs", portalKey: "mca",
    rule: { type: "slab", field: "contribution", slabs: [{ upTo: 100_000, amount: 5_000 }, { upTo: 500_000, amount: 10_000 }, { upTo: 1_000_000, amount: 15_000 }, { upTo: null, amount: null }] },
    status: "pending", evidenceUrl: EVIDENCE.mca },
  unknown("stamp-duty-llp", "State stamp duty on the LLP agreement", "State government", "state"),
  unknown("llp-closure", "Form 24 (LLP closure) fee", "Ministry of Corporate Affairs", "mca"),

  // ---------- GST ----------
  pendingZero("gst-registration", "GST registration fee", "GST Network / CBIC", "gst", EVIDENCE.gst, "No government fee for a GST registration application on the GST portal; confirm on gst.gov.in."),
  pendingZero("gst-application", "GST portal application fee", "GST Network / CBIC", "gst", EVIDENCE.gst, "Amendment, cancellation, revocation, LUT and refund applications are filed on the GST portal without a filing fee; confirm on gst.gov.in."),
  pendingZero("gst-return", "GST return filing fee", "GST Network / CBIC", "gst", EVIDENCE.gst, "Returns are filed without a filing fee. Tax payable and late fees are separate."),
  unknown("gst-late-fee", "GST late fee", "GST Network / CBIC", "gst", "Late fees under the CGST and SGST Acts depend on the return and delay; not yet verified.",
    { isAdditionalFee: true, includeWhen: { field: "daysLate", is: "positive" } }),
  pendingZero("eway-einvoice", "E-way bill / e-invoice portal fee", "GST Network / CBIC", "gst", EVIDENCE.gst, "Generated on the government portals without a fee; confirm."),
  unknown("gst-appeal", "GST appeal fees", "GST Network / CBIC", "gst", "Mandatory pre-deposit is a tax deposit, not a fee, and is never shown as one."),

  // ---------- Income tax ----------
  pendingZero("itr-filing", "Income tax return filing fee", "Income Tax Department", "itd", EVIDENCE.itd, "No fee to e-file a return. Tax, interest and late fees are separate."),
  unknown("itr-late-fee", "Late filing fee under section 234F", "Income Tax Department", "itd", undefined, { isAdditionalFee: true, includeWhen: { field: "daysLate", is: "positive" } }),
  pendingZero("tds-return", "TDS / TCS return filing fee", "Income Tax Department", "itd", EVIDENCE.itd, "No fee to file. Late fees and interest are separate."),
  unknown("tds-late-fee", "Late filing fee under section 234E", "Income Tax Department", "itd", undefined, { isAdditionalFee: true, includeWhen: { field: "daysLate", is: "positive" } }),
  { key: "tan", label: "TAN processing fee (incl. GST charged by Protean)", authority: "Protean eGov for the Income Tax Department", portalKey: "protean",
    rule: { type: "fixed", amount: 7_700 }, status: "verified", evidenceUrl: EVIDENCE.protean, lastVerified: V,
    notes: "₹65 application charge + 18% GST = ₹77, as stated on the Protean TAN guidelines page." },
  unknown("it-appeal", "Appeal fee to CIT(A)", "Income Tax Department", "itd"),

  // ---------- Registrations ----------
  { key: "udyam", label: "Udyam registration fee", authority: "Ministry of MSME", portalKey: "udyam", rule: { type: "zero" },
    status: "verified", evidenceUrl: EVIDENCE.udyam, lastVerified: V, notes: "The portal states registration is free and no fee is payable to anyone." },
  pendingZero("dpiit", "DPIIT recognition fee", "DPIIT, Startup India", "startupindia", EVIDENCE.startupindia, "No fee for recognition; confirm on startupindia.gov.in."),
  { key: "iec", label: "IEC application fee", authority: "Directorate General of Foreign Trade", portalKey: "dgft", rule: { type: "fixed", amount: 50_000 },
    status: "verified", evidenceUrl: EVIDENCE.apedaIec, lastVerified: V, notes: "₹500 for a new IEC (₹200 for a modification), per APEDA's IEC guide." },
  { key: "fssai", label: "FSSAI registration / licence fee", authority: "Food Safety and Standards Authority of India", portalKey: "fssai",
    rule: { type: "matrix", yearsField: "years", rows: [
      { when: { licence: "registration" }, amount: 10_000 },
      { when: { licence: "state", stateBand: "2000" }, amount: 200_000 },
      { when: { licence: "state", stateBand: "3000" }, amount: 300_000 },
      { when: { licence: "state", stateBand: "5000" }, amount: 500_000 },
      { when: { licence: "state", stateBand: "unsure" }, amount: null },
      { when: { licence: "central", centralBand: "7500" }, amount: 750_000 },
      { when: { licence: "central", centralBand: "2000" }, amount: 200_000 },
    ] },
    status: "needs_review", evidenceUrl: EVIDENCE.fssaiKob, lastVerified: V,
    notes: "Per year: registration ₹100; state licence ₹2,000/₹3,000/₹5,000 by kind of business; central licence ₹7,500 (₹2,000 for some categories), as listed in FoSCoS's kind-of-business document. Revised turnover thresholds from 1 April 2026 have been reported; confirm the category before quoting." },
  pendingZero("epfo", "EPF establishment registration fee", "EPFO", "epfo", EVIDENCE.epfo, "Registration on the Shram Suvidha / EPFO portal has no fee; confirm."),
  pendingZero("esic", "ESIC employer registration fee", "ESIC", "esic", EVIDENCE.esic, "Registration has no fee; confirm."),
  unknown("shops-establishment", "Shops and Establishment registration fee", "State labour department", "state", "Set by each state, often by number of employees."),
  unknown("professional-tax", "Professional tax registration fee", "State tax department", "state", "Set by each state that levies professional tax."),
  unknown("trade-licence", "Trade licence fee", "Municipal corporation / local body", "municipal"),
  unknown("rera", "RERA registration fee", "State RERA authority", "state"),
  unknown("legal-metrology", "Legal Metrology registration fee", "Legal Metrology department", "state"),
  unknown("icegate", "ICEGATE registration fee", "CBIC, ICEGATE", "icegate"),
  unknown("firm-registration", "Partnership firm registration fee", "State Registrar of Firms", "state"),
  unknown("depends-on-registrations", "Government fees of the registrations you choose", "Several authorities", "state",
    "Each registration (GST, Udyam, Shops and Establishment…) has its own fee, shown on its own service."),

  // ---------- Intellectual property ----------
  { key: "tm-application", label: "Trade mark application (TM-A)", authority: "Office of the CGPDTM (IP India)", portalKey: "ipindia",
    rule: { type: "perUnit", unitField: "classes", unitLabel: "class", rates: TM_CAT(450_000, 900_000, 500_000, 1_000_000) },
    status: "verified", evidenceUrl: EVIDENCE.ipindiaTm, lastVerified: V, reference: "Trade Marks Rules, 2017, First Schedule, entry 1",
    notes: "Per class and per mark." },
  { key: "tm-renewal", label: "Trade mark renewal (TM-R)", authority: "Office of the CGPDTM (IP India)", portalKey: "ipindia",
    rule: { type: "perUnit", unitField: "classes", unitLabel: "class", rates: [{ when: { filingMode: "e" }, amount: 900_000 }, { when: { filingMode: "physical" }, amount: 1_000_000 }] },
    status: "verified", evidenceUrl: EVIDENCE.ipindiaTm, lastVerified: V, reference: "Trade Marks Rules, 2017, First Schedule, entry 3",
    notes: "Surcharges apply to late renewal and restoration; not included." },
  { key: "tm-search-certificate", label: "Official search and certificate (TM-C)", authority: "Office of the CGPDTM (IP India)", portalKey: "ipindia",
    rule: { type: "perUnit", unitField: "classes", unitLabel: "class", rates: [{ when: { filingMode: "e" }, amount: 900_000 }, { when: { filingMode: "physical" }, amount: 1_000_000 }] },
    status: "verified", evidenceUrl: EVIDENCE.ipindiaTm, lastVerified: V, reference: "Trade Marks Rules, 2017, First Schedule, entry 6",
    includeWhen: { field: "officialSearch", is: "truthy" } },
  pendingZero("tm-public-search", "IP India public search", "Office of the CGPDTM (IP India)", "ipindia", EVIDENCE.ipindiaTm, "The public trade mark search is free to use; confirm."),
  unknown("tm-objection", "Fees connected with an objection (hearing, extension)", "Office of the CGPDTM (IP India)", "ipindia"),
  unknown("tm-assignment", "Assignment request fee (TM-P)", "Office of the CGPDTM (IP India)", "ipindia"),
  { key: "copyright", label: "Copyright application (Form XIV)", authority: "Copyright Office", portalKey: "copyright",
    rule: { type: "matrix", yearsField: "works", unitLabel: "work", rows: [
      { when: { workType: "literary" }, amount: 50_000 },
      { when: { workType: "artistic-goods" }, amount: 200_000 },
      { when: { workType: "film" }, amount: 500_000 },
      { when: { workType: "sound" }, amount: 200_000 },
    ] },
    status: "verified", evidenceUrl: EVIDENCE.copyright, lastVerified: V, reference: "Copyright Rules, 2013, Second Schedule, items 9, 11, 13",
    notes: "Per work." },
  { key: "patent-form1", label: "Patent application (Form 1, e-filing, up to 30 pages and 10 claims)", authority: "Office of the CGPDTM (IP India)", portalKey: "ipindia",
    rule: { type: "perUnit", unitField: "applications", unitLabel: "application", rates: [{ when: { applicantType: "special" }, amount: 160_000 }, { when: { applicantType: "other" }, amount: 800_000 }] },
    status: "pending", evidenceUrl: EVIDENCE.ipindiaPatentSchedule, reference: "Patents Rules, 2003, First Schedule, entry 1",
    notes: "Examination request (Form 18) and extra pages/claims are separate fees, not yet verified." },
  { key: "design-form1", label: "Design application (Form 1)", authority: "Office of the CGPDTM (IP India)", portalKey: "ipindia",
    rule: { type: "perUnit", unitField: "applications", unitLabel: "application", rates: [{ when: { applicantType: "special" }, amount: 100_000 }, { when: { applicantType: "other" }, amount: 400_000 }] },
    status: "pending", evidenceUrl: EVIDENCE.ipindiaDesignSchedule, reference: "Designs Rules, 2001, First Schedule (as amended in 2021)" },

  // ---------- Certifications and NGOs ----------
  unknown("bis", "BIS certification fees", "Bureau of Indian Standards", "bis", "Application, marking and testing fees vary by product and scheme."),
  pendingZero("ngo-darpan", "NGO Darpan registration fee", "NITI Aayog", "ngodarpan", EVIDENCE.ngodarpan, "No fee; confirm."),
  pendingZero("itd-12a-80g", "Form 10A / 10AB filing fee", "Income Tax Department", "itd", EVIDENCE.itd, "No fee to file; confirm."),
  unknown("trust-registration", "Trust deed registration and stamp duty", "State registration department", "state"),
  unknown("society-registration", "Society registration fee", "State Registrar of Societies", "state"),
];

export const FEE_MAP: Record<string, FeeComponent> = Object.fromEntries(FEES.map((f) => [f.key, f]));
