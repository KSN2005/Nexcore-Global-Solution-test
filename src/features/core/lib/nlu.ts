/** Language, numbers, periods and intents for CORE. Deterministic and cheap: no model call. */
import { INDIAN_STATES } from "@/config/pricing/sources";

export type Lang = "en" | "hi-Latn" | "hi";
export type Intent =
  | "greeting" | "thanks" | "confirm_yes" | "confirm_no" | "example" | "gst_calc" | "emi" | "gst_late_fee"
  | "gst_registration" | "roc_new_company" | "pricing" | "other";
export type Period = { from: string; to: string; label: string; explicit: boolean };
export type Slots = {
  amount?: number; rate?: number; mode?: "inclusive" | "exclusive"; interstate?: boolean;
  years?: number; months?: number; supplyType?: "goods" | "services" | "both"; state?: string;
  turnover?: number; turnoverClass?: "nil" | "upto1.5cr" | "1.5to5cr" | "above5cr"; returnForm?: string; incorporatedMonth?: string;
};

const ROMAN_HI = /\b(kya|kyaa|hai|hain|mujhe|muje|meri|mera|mere|karna|karni|karne|kab|kitna|kitni|kitne|kaise|kaun|lena|leni|padega|padegi|chahiye|bata|batao|bataiye|bhai|nahi|nahin|aur|mein|hoga|hogi|wala|wali|sirf|agar|toh|iska|iske|ab|bani|saal|lagega|lagegi|jama|jodo|nikalo|samjhao|dijiye|haan|ji|par|wala|lo|do)\b/gi;
const DEVANAGARI = /[ऀ-ॿ]/;

export function detectLang(text: string, previous?: Lang): Lang {
  if (DEVANAGARI.test(text)) return "hi";
  const hits = (text.match(ROMAN_HI) ?? []).length;
  if (hits >= 2 || (hits === 1 && text.trim().split(/\s+/).length <= 4)) return "hi-Latn";
  if (/[a-z]{3,}/i.test(text) && hits === 0 && text.trim().split(/\s+/).length >= 3) return "en";
  return previous ?? "en";
}

const UNIT: Record<string, number> = { k: 1e3, thousand: 1e3, hazar: 1e3, hazaar: 1e3, "हज़ार": 1e3, "हजार": 1e3, lakh: 1e5, lac: 1e5, lakhs: 1e5, "लाख": 1e5, crore: 1e7, cr: 1e7, crores: 1e7, "करोड़": 1e7 };
const DEV_DIGITS = "०१२३४५६७८९";
const normDigits = (s: string) => s.replace(/[०-९]/g, (d) => String(DEV_DIGITS.indexOf(d)));

/** All money-like numbers in the text (₹, lakh, crore, k), excluding percentages and durations. */
export function moneyAmounts(raw: string): number[] {
  const t = normDigits(raw).toLowerCase().replace(/(\d),(?=\d)/g, "$1");
  const out: number[] = [];
  const re = /(?:₹|rs\.?|inr|rupees?)?\s*(\d+(?:\.\d+)?)\s*(k|thousand|hazaa?r|हज़ार|हजार|lakhs?|lac|लाख|crores?|cr|करोड़)?(?!\s*(?:%|percent|pratishat|प्रतिशत|saal|sal|years?|yrs?|months?|mahine|महीन|वर्ष|साल|days?|din|दिन|class))/g;
  for (const m of t.matchAll(re)) {
    const n = Number(m[1]) * (m[2] ? UNIT[m[2].replace(/s$/, "")] ?? UNIT[m[2]] ?? 1 : 1);
    const hasMarker = /₹|rs|inr|rupee/.test(m[0]) || m[2];
    if (hasMarker || n >= 100) out.push(n);
  }
  return out;
}
export const percent = (t: string) => { const m = normDigits(t).match(/(\d+(?:\.\d+)?)\s*(%|percent|pratishat|प्रतिशत)/i); return m ? Number(m[1]) : undefined; };
const years = (t: string) => { const m = normDigits(t).match(/(\d+(?:\.\d+)?)\s*(years?|yrs?|saal|sal|वर्ष|साल)\b/i); return m ? Number(m[1]) : undefined; };
const months = (t: string) => { const m = normDigits(t).match(/(\d+)\s*(months?|mahine|महीने|महीना)\b/i); return m ? Number(m[1]) : undefined; };

const iso = (d: Date) => d.toISOString().slice(0, 10);
export function fyOf(d: Date) { const y = d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1; return { from: `${y}-04-01`, to: `${y + 1}-03-31`, label: `FY ${y}-${String((y + 1) % 100).padStart(2, "0")}` }; }

/** Periods the user mentions; otherwise today (not explicit). */
export function resolvePeriod(text: string, now: Date, previous?: Period): Period {
  const t = normDigits(text).toLowerCase();
  const fy = t.match(/(?:fy|f\.y\.|financial year|vitt varsh|वित्त वर्ष)?\s*(20\d\d)\s*[-–/]\s*(\d{2,4})\b/);
  if (fy) { const y = Number(fy[1]); return { from: `${y}-04-01`, to: `${y + 1}-03-31`, label: `FY ${y}-${String((y + 1) % 100).padStart(2, "0")}`, explicit: true }; }
  if (/last quarter|previous quarter|pichl[ia] (quarter|timahi)|पिछली तिमाही/.test(t)) {
    const m = now.getUTCMonth(), y = now.getUTCFullYear();
    const qStartMonth = [0, 3, 6, 9][Math.floor(m / 3)] - 3;
    const s = new Date(Date.UTC(y, qStartMonth, 1)), e = new Date(Date.UTC(y, qStartMonth + 3, 0));
    return { from: iso(s), to: iso(e), label: `${s.toLocaleString("en-IN", { month: "short", timeZone: "UTC" })}–${e.toLocaleString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" })}`, explicit: true };
  }
  const yr = t.match(/\b(?:in|year|saal|mein|में)\s+(20[0-4]\d)\b|\b(20[0-4]\d)\s+(?:mein|में|me)\b/);
  if (yr) { const y = Number(yr[1] ?? yr[2]); return { from: `${y}-01-01`, to: `${y}-12-31`, label: String(y), explicit: true }; }
  if (previous?.explicit) return previous;
  const f = fyOf(now);
  return { from: iso(now), to: iso(now), label: `today (${f.label})`, explicit: false };
}

const has = (t: string, re: RegExp) => re.test(t);
export function detectIntent(raw: string, prevTopic?: Intent): Intent {
  const t = normDigits(raw).toLowerCase().trim();
  if (/^(hi+|hello|hey|namaste|namaskar|नमस्ते|good (morning|evening|afternoon))\b[\s!.,]*$/.test(t) || /^(hi|hello|namaste)\b.{0,12}$/.test(t)) return "greeting";
  if (/^(thanks|thank you|thx|shukriya|dhanyavaad|धन्यवाद)\b/.test(t)) return "thanks";
  if (/^(yes|haan|haa|ha|ji|ji haan|sahi( hai)?|correct|right|हाँ|हां|सही)\b[\s.!]*$/.test(t)) return "confirm_yes";
  if (/^(no|nahi|nahin|galat|wrong|नहीं|गलत)\b[\s.!]*$/.test(t)) return "confirm_no";
  if (has(t, /\b(example|udaharan|misaal)\b|उदाहरण|iska example|ek example/)) return "example";
  if (has(t, /late ?fee|penalty|jurmana|जुर्माना|लेट फीस|der se|deri se|late fil/) && has(t, /gst|gstr|return|3b|रिटर्न/)) return "gst_late_fee";
  if (has(t, /\bemi\b|loan|ईएमआई|किस्त|kisht|karz|ऋण/) && (moneyAmounts(t).length || percent(t) !== undefined || years(t) !== undefined)) return "emi";
  if (has(t, /gst|जीएसटी/) && moneyAmounts(t).length && (percent(t) !== undefined || has(t, /calculat|inclusive|exclusive|include|add|jod|nikal|remove|kitna|kitni|hata|reverse|से|जोड़|निकाल/))) return "gst_calc";
  if (has(t, /\b(price|pricing|cost|fees?|charges?|kharcha|kharch|kitne paise|खर्च|फीस)\b/) && !has(t, /late/)) return "pricing";
  if (has(t, /regist|gstin|panjikaran|पंजीकरण|रजिस्ट्रेशन|threshold|limit|seema|सीमा/) && has(t, /gst|जीएसटी|turnover|टर्नओवर|goods|services|maal/)
    && has(t, /\bkab\b|when|limit|threshold|seema|सीमा|liable|required|zaroori|zaruri|compulsory|mandatory|padega|padegi|do i need|need to|kya .*lena|कब|ज़रूरी|जरूरी|lagega|lena hai kya/)) return "gst_registration";
  if (has(t, /company|कंपनी|pvt|llp/) && has(t, /bani|bana|incorporat|registered|बनी|खुली|khuli/) && has(t, /file|filing|kya karna|compliance|करना|फाइल|ab kya/)) return "roc_new_company";
  if (prevTopic && has(t, /^(aur|and|what if|agar|if|toh|to|phir|और|अगर)\b|sirf goods|only goods|services|turnover|crore|lakh|state|\b(delhi|maharashtra|karnataka|haryana)\b/)) return prevTopic;
  return "other";
}

export function extractSlots(raw: string, prev: Slots = {}): Slots {
  const t = normDigits(raw).toLowerCase();
  const s: Slots = { ...prev };
  const amts = moneyAmounts(t);
  if (amts.length) { s.amount = amts[0]; s.turnover = amts[0]; }
  const p = percent(t); if (p !== undefined) s.rate = p;
  if (/inclusive|including|incl\.?|included|ke saath|sahit|सहित|remove|nikal|hatao|reverse|back ?calc|निकाल/.test(t)) s.mode = "inclusive";
  else if (/exclusive|excluding|excl\.?|add|jod|plus|जोड़/.test(t)) s.mode = "exclusive";
  if (/igst|inter-?state|dusre state|bahar ke state|अंतरराज्यीय/.test(t)) s.interstate = true;
  const y = years(t); if (y !== undefined) s.years = y;
  const m = months(t); if (m !== undefined) s.months = m;
  if (/(only|sirf|keval|bas) (goods|maal|saman)|goods hi|exclusively goods|सिर्फ (माल|सामान)|केवल (माल|वस्तु)/.test(t)) s.supplyType = "goods";
  else if (/services? (bhi|too|also)|goods (aur|and|&) services|dono|both|सेवा भी|माल और सेवा/.test(t)) s.supplyType = "both";
  else if (/\b(only|sirf) services?\b|service provider|services? deta|सेवा/.test(t)) s.supplyType = "services";
  const st = INDIAN_STATES.find((x) => t.includes(x.toLowerCase())); if (st) s.state = st;
  if (/nil (tax|return)|tax nil|zero tax|nil liability|शून्य/.test(t)) s.turnoverClass = "nil";
  else if (s.turnover !== undefined && /turnover|टर्नओवर|crore|cr\b/.test(t)) s.turnoverClass = s.turnover <= 1.5e7 ? "upto1.5cr" : s.turnover <= 5e7 ? "1.5to5cr" : "above5cr";
  const f = t.match(/gstr-?\s?(1|3b|4|9|9c)\b/); if (f) s.returnForm = `GSTR-${f[1].toUpperCase()}`;
  const mon = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/); if (mon) s.incorporatedMonth = mon[1];
  return s;
}
