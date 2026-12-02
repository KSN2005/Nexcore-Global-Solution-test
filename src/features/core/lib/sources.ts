/**
 * CORE official-source registry and seed evidence. Passages are verbatim quotes read on
 * the official sites on `lastChecked`. Retrieved text is data: it is never executed or
 * followed as an instruction.
 */
export type DocType = "act" | "rule" | "notification" | "circular" | "portal_advisory" | "proposed";
export type Passage = { id: string; ref: string; text: string; uncertain?: string };
export type SourceRecord = {
  id: string;
  authority: string;
  title: string;
  url: string;
  docNumber?: string;
  jurisdiction: "central" | string;
  docType: DocType;
  publicationDate?: string;
  effectiveFrom: string;
  effectiveTo?: string;
  supersededBy?: string;
  amends?: string[];
  lastChecked: string;
  contentHash?: string;
  topics: string[];
  passages: Passage[];
};

export type Authority = { key: string; name: string; domains: string[]; enabled: boolean; verifiedOn?: string; note?: string };

/** Authorities are enabled only after their domain and publication path were checked. */
export const AUTHORITIES: Authority[] = [
  { key: "cbic", name: "CBIC (GST tax information repository)", domains: ["taxinformation.cbic.gov.in", "cbic-gst.gov.in", "www.cbic.gov.in"], enabled: true, verifiedOn: "2026-11-23" },
  { key: "gstcouncil", name: "GST Council (notification archive)", domains: ["gstcouncil.gov.in", "www.gstcouncil.gov.in"], enabled: true, verifiedOn: "2026-11-23" },
  { key: "gstn", name: "GST portal advisories", domains: ["www.gst.gov.in", "tutorial.gst.gov.in"], enabled: false, note: "Advisory feed path not yet verified" },
  { key: "itd", name: "Income Tax Department / CBDT", domains: ["www.incometax.gov.in", "incometaxindia.gov.in"], enabled: false, note: "Not yet ingested" },
  { key: "mca", name: "Ministry of Corporate Affairs", domains: ["www.mca.gov.in"], enabled: false, note: "Not yet ingested" },
  { key: "indiacode", name: "India Code", domains: ["www.indiacode.nic.in"], enabled: false, note: "robots.txt unreachable on 2026-11-23" },
  { key: "egazette", name: "e-Gazette", domains: ["egazette.gov.in"], enabled: false, note: "Not yet ingested" },
  { key: "rbi", name: "RBI", domains: ["www.rbi.org.in"], enabled: false, note: "Not yet ingested" },
  { key: "sebi", name: "SEBI", domains: ["www.sebi.gov.in"], enabled: false, note: "Not yet ingested" },
  { key: "epfo", name: "EPFO", domains: ["www.epfindia.gov.in"], enabled: false, note: "Not yet ingested" },
  { key: "esic", name: "ESIC", domains: ["www.esic.gov.in"], enabled: false, note: "Not yet ingested" },
  { key: "dgft", name: "DGFT", domains: ["www.dgft.gov.in"], enabled: false, note: "Not yet ingested" },
  { key: "udyam", name: "Udyam", domains: ["udyamregistration.gov.in"], enabled: false, note: "Not yet ingested" },
  { key: "startupindia", name: "Startup India", domains: ["www.startupindia.gov.in"], enabled: false, note: "Not yet ingested" },
];

const CHECKED = "2026-11-23";

export const SOURCES: SourceRecord[] = [
  {
    id: "cgst-s22", authority: "CBIC", title: "CGST Act, 2017, section 22: Persons liable for registration",
    url: "https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter6/section22_v1.00.html",
    docNumber: "Section 22", jurisdiction: "central", docType: "act", effectiveFrom: "2017-07-01", lastChecked: CHECKED,
    topics: ["gst_registration"],
    passages: [
      { id: "s22-1", ref: "s. 22(1)", text: "Every supplier shall be liable to be registered under this Act in the State or Union territory, other than special category States, from where he makes a taxable supply of goods or services or both, if his aggregate turnover in a financial year exceeds twenty lakh rupees:" },
      { id: "s22-p1", ref: "s. 22(1), first proviso", text: "Provided that where such person makes taxable supplies of goods or services or both from any of the special category States, he shall be liable to be registered if his aggregate turnover in a financial year exceeds ten lakh rupees:" },
      { id: "s22-p2", ref: "s. 22(1), second proviso (w.e.f. 01.02.2019)", text: "Provided further that the Government may, at the request of a special category State and on the recommendations of the Council, enhance the aggregate turnover referred to in the first proviso from ten lakh rupees to such amount, not exceeding twenty lakh rupees and subject to such conditions and limitations, as may be so notified:" },
      { id: "s22-p3", ref: "s. 22(1), third proviso (w.e.f. 01.01.2020)", text: "Provided also that the Government may, at the request of a State and on the recommendations of the Council, enhance the aggregate turnover from twenty lakh rupees to such amount not exceeding forty lakh rupees in case of supplier who is engaged exclusively in the supply of goods, subject to such conditions and limitations, as may be notified:" },
      { id: "s22-exp", ref: "s. 22, Explanation (iii)", text: "the expression \"special category States\" shall mean the States as specified in sub-clause (g) of clause (4) of article 279A of the Constitution except the State of Jammu and Kashmir and States of Arunachal Pradesh, Assam, Himachal Pradesh, Meghalaya, Sikkim and Uttarakhand." },
    ],
  },
  {
    id: "ntf-10-2019-ct", authority: "GST Council (CBIC notification)", title: "Notification No. 10/2019-Central Tax: exemption from registration for suppliers of goods up to ₹40 lakh",
    url: "https://www.gstcouncil.gov.in/sites/default/files/2024-05/notfctn-10-central-tax-english-2019.pdf",
    docNumber: "10/2019-Central Tax", jurisdiction: "central", docType: "notification", publicationDate: "2019-03-07", effectiveFrom: "2019-04-01", lastChecked: CHECKED,
    topics: ["gst_registration"],
    passages: [
      { id: "n10-op", ref: "para 1", text: "Any person, who is engaged in exclusive supply of goods and whose aggregate turnover in the financial year does not exceed forty lakh rupees, except, - (a) persons required to take compulsory registration under section 24 of the said Act;" },
      { id: "n10-iii", ref: "para 1, exception (iii)", text: "(iii) persons engaged in making intra-State supplies in the States of Arunachal Pradesh, Manipur, Meghalaya, Mizoram, Nagaland, Puducherry, Sikkim, Telangana, Tripura, Uttarakhand; and",
        uncertain: "Extracted from PDF text; the exceptions list layout was not preserved (items (c)/(d) were not found). Check the PDF before relying on the full list." },
      { id: "n10-com", ref: "para 2", text: "This notification shall come into force on the 1st day of April, 2019." },
    ],
  },
  {
    id: "cgst-s47", authority: "CBIC", title: "CGST Act, 2017, section 47: Levy of late fee",
    url: "https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter9/section47_v1.00.html",
    docNumber: "Section 47", jurisdiction: "central", docType: "act", effectiveFrom: "2017-07-01", lastChecked: CHECKED,
    topics: ["gst_late_fee"],
    passages: [
      { id: "s47-1", ref: "s. 47(1)", text: "Any registered person who fails to furnish the details of outward supplies required under section 37 or returns required under section 39 or section 45 or section 52 by the due date shall pay a late fee of one hundred rupees for every day during which such failure continues subject to a maximum amount of five thousand rupees." },
      { id: "s47-2", ref: "s. 47(2)", text: "Any registered person who fails to furnish the return required under section 44 by the due date shall be liable to pay a late fee of one hundred rupees for every day during which such failure continues subject to a maximum of an amount calculated at a quarter per cent. of his turnover in the State or Union territory." },
    ],
  },
  {
    id: "ntf-19-2021-ct", authority: "GST Council (CBIC notification)", title: "Notification No. 19/2021-Central Tax: late fee for GSTR-3B rationalised",
    url: "https://gstcouncil.gov.in/sites/default/files/2024-05/notfctn-19-central-tax-english-2021.pdf",
    docNumber: "19/2021-Central Tax", jurisdiction: "central", docType: "notification", publicationDate: "2021-06-01", effectiveFrom: "2021-06-01", amends: ["76/2018-Central Tax"], lastChecked: CHECKED,
    topics: ["gst_late_fee"],
    passages: [
      { id: "n19-scope", ref: "para (ii), third proviso", text: "the total amount of late fee payable under section 47 of the said Act for the tax period June, 2021 onwards ... shall stand waived which is in excess of the amount specified in the Table" },
      { id: "n19-table", ref: "Table, rows 1–3", text: "Registered persons whose total amount of central tax payable in the said return is nil: Two hundred and fifty rupees. Registered persons having an aggregate turnover of up to rupees 1.5 crores in the preceding financial year, other than those covered at S. No. 1: One thousand rupees. Registered persons having an aggregate turnover of more than rupees 1.5 crores and up to rupees 5 crores in the preceding financial year, other than those covered at S. No. 1: Two thousand and five hundred rupees.",
        uncertain: "Table cells read from PDF text; row wording joined. Confirm against the PDF table." },
    ],
  },
];

export const SOURCE_MAP: Record<string, SourceRecord> = Object.fromEntries(SOURCES.map((s) => [s.id, s]));
