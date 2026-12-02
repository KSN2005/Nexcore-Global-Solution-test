/** Government portals and authorities referenced by the pricing catalogue. */
export type Portal = { key: string; authority: string; ministry?: string; url: string };

export const PORTALS: Portal[] = [
  { key: "mca", authority: "Ministry of Corporate Affairs", ministry: "Ministry of Corporate Affairs", url: "https://www.mca.gov.in/" },
  { key: "gst", authority: "GST Network / CBIC", ministry: "Ministry of Finance", url: "https://www.gst.gov.in/" },
  { key: "itd", authority: "Income Tax Department", ministry: "Ministry of Finance", url: "https://www.incometax.gov.in/" },
  { key: "protean", authority: "Protean eGov (for the Income Tax Department)", ministry: "Ministry of Finance", url: "https://tin.tin.nsdl.com/" },
  { key: "ipindia", authority: "Office of the CGPDTM (IP India)", ministry: "Ministry of Commerce and Industry (DPIIT)", url: "https://ipindia.gov.in/" },
  { key: "copyright", authority: "Copyright Office", ministry: "Ministry of Commerce and Industry (DPIIT)", url: "https://copyright.gov.in/" },
  { key: "dgft", authority: "Directorate General of Foreign Trade", ministry: "Ministry of Commerce and Industry", url: "https://www.dgft.gov.in/" },
  { key: "fssai", authority: "Food Safety and Standards Authority of India", ministry: "Ministry of Health and Family Welfare", url: "https://foscos.fssai.gov.in/" },
  { key: "epfo", authority: "Employees' Provident Fund Organisation", ministry: "Ministry of Labour and Employment", url: "https://www.epfindia.gov.in/" },
  { key: "esic", authority: "Employees' State Insurance Corporation", ministry: "Ministry of Labour and Employment", url: "https://www.esic.gov.in/" },
  { key: "udyam", authority: "Ministry of MSME", ministry: "Ministry of Micro, Small and Medium Enterprises", url: "https://udyamregistration.gov.in/" },
  { key: "startupindia", authority: "DPIIT, Startup India", ministry: "Ministry of Commerce and Industry", url: "https://www.startupindia.gov.in/" },
  { key: "icegate", authority: "CBIC, ICEGATE", ministry: "Ministry of Finance", url: "https://www.icegate.gov.in/" },
  { key: "bis", authority: "Bureau of Indian Standards", ministry: "Ministry of Consumer Affairs", url: "https://www.bis.gov.in/" },
  { key: "ngodarpan", authority: "NITI Aayog, NGO Darpan", url: "https://ngodarpan.gov.in/" },
  { key: "state", authority: "State government department", url: "https://www.india.gov.in/" },
  { key: "municipal", authority: "Municipal corporation / local body", url: "https://www.india.gov.in/" },
  { key: "none", authority: "No government filing", url: "" },
  { key: "private", authority: "Private certification / issuing body", url: "" },
];

export const portal = (key: string) => PORTALS.find((p) => p.key === key) ?? PORTALS.find((p) => p.key === "none")!;

/** Official pages the verified amounts were read from. */
export const EVIDENCE = {
  ipindiaTm: "https://www.ipindia.gov.in/pages/trade-marks/learn/forms-and-official-fees",
  mcaZeroFee: "https://www.mca.gov.in/content/mca/global/en/ease-of-doing-business/initiatives.html",
  udyam: "https://udyamregistration.gov.in/",
  copyright: "https://copyright.gov.in/Copyright_Rules_2013/second_schedule.html",
  fssaiKob: "https://foscos.fssai.gov.in/assets/docs/KindofBusinessEligibilityLatest.pdf",
  protean: "https://tin.tin.nsdl.com/tan/GuidelinesTanRegistration.html",
  apedaIec: "https://agriexchange.apeda.gov.in/Ready%20Reckoner/IEC.aspx",
  ipindiaDesignSchedule: "https://ipindia.gov.in/",
  ipindiaPatentSchedule: "https://www.ipindia.gov.in/writereaddata/Portal/ev/schedules/Schedule_1.pdf",
  gst: "https://www.gst.gov.in/",
  mca: "https://www.mca.gov.in/",
  itd: "https://www.incometax.gov.in/",
  startupindia: "https://www.startupindia.gov.in/",
  epfo: "https://www.epfindia.gov.in/",
  esic: "https://www.esic.gov.in/",
  ngodarpan: "https://ngodarpan.gov.in/",
};

export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh",
  "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir",
  "Ladakh", "Lakshadweep", "Puducherry",
];
