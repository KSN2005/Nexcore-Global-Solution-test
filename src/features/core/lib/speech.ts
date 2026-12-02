/**
 * Spoken numbers in, spoken numbers out.
 * - wordsToDigits: "ek lakh atharah hazaar" / "one lakh eighteen thousand" / "fifty-nine thousand" → digits.
 * - speechify: display text → text for TTS (₹ amounts in lakh/crore words, finance terms spelled out).
 */
import type { Lang } from "./nlu";

const HI = ["", "ek", "do", "teen", "chaar", "paanch", "chhah", "saat", "aath", "nau", "das", "gyaarah", "baarah", "terah", "chaudah", "pandrah", "solah", "satrah", "atharah", "unnees",
  "bees", "ikkees", "baaees", "teyees", "chaubees", "pachchees", "chhabbees", "sattaees", "atthaees", "untees", "tees", "ikattees", "battees", "taintees", "chauntees", "paintees", "chhattees", "saintees", "adtees", "untaalees",
  "chaalees", "iktaalees", "bayaalees", "taintaalees", "chauvaalees", "paintaalees", "chhiyaalees", "saintaalees", "adtaalees", "unchaas", "pachaas", "ikyaavan", "baavan", "tirpan", "chauvan", "pachpan", "chhappan", "sattaavan", "atthaavan", "unsath",
  "saath", "iksath", "baasath", "tirsath", "chausath", "painsath", "chhiyaasath", "sadsath", "adsath", "unhattar", "sattar", "ikhattar", "bahattar", "tihattar", "chauhattar", "pachhattar", "chhihattar", "satattar", "athattar", "unaasi",
  "assi", "ikyaasi", "bayaasi", "tiraasi", "chauraasi", "pachaasi", "chhiyaasi", "sattaasi", "atthaasi", "nawaasi", "nabbe", "ikyaanave", "baanave", "tiraanave", "chauraanave", "pachaanave", "chhiyaanave", "sattaanave", "atthaanave", "ninyaanave"];
const EN_ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** Spelling-tolerant key for Roman Hindi: collapse doubled letters, drop a trailing h, w→v, ee→i, oo→u. */
const key = (w: string) => w.toLowerCase().replace(/ee/g, "i").replace(/oo/g, "u").replace(/w/g, "v").replace(/(.)\1+/g, "$1").replace(/h$/, "");
const SMALL = new Map<string, number>();
HI.forEach((w, i) => { if (w) SMALL.set(key(w), i); });
for (const [w, n] of [["chhe", 6], ["che", 6], ["char", 4], ["panch", 5], ["athara", 18], ["attharah", 18], ["unnis", 19], ["bis", 20], ["pachas", 50], ["sath", 60], ["sau", 100]] as const) SMALL.set(key(w), n);
const EN_SMALL = new Map<string, number>();
EN_ONES.forEach((w, i) => { if (w) EN_SMALL.set(w, i); });
EN_TENS.forEach((w, i) => { if (w) EN_SMALL.set(w, i * 10); });
const MULT: Record<string, number> = { hundred: 100, sau: 100, thousand: 1e3, hazaar: 1e3, hazar: 1e3, hajar: 1e3, hajaar: 1e3, "हज़ार": 1e3, "हजार": 1e3, lakh: 1e5, lac: 1e5, lakhs: 1e5, "लाख": 1e5, crore: 1e7, crores: 1e7, karod: 1e7, karor: 1e7, "करोड़": 1e7 };
const UNIT_AFTER = /^(percent|pratishat|%|rupaye|rupaiye|rupees?|rs|saal|sal|years?|mahine|months?|din|days?|प्रतिशत|रुपये|साल)$/i;

function wordValue(tok: string): number | null {
  const t = tok.toLowerCase();
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t);
  if (EN_SMALL.has(t)) return EN_SMALL.get(t)!;
  const parts = t.split("-");
  if (parts.length === 2 && EN_SMALL.has(parts[0]) && EN_SMALL.has(parts[1])) return EN_SMALL.get(parts[0])! + EN_SMALL.get(parts[1])!;
  const k = key(t);
  return SMALL.has(k) && k !== key("sau") ? SMALL.get(k)! : null;
}
const multOf = (tok: string) => MULT[tok.toLowerCase()] ?? (key(tok) === key("hazaar") ? 1e3 : undefined);

/** Replace spoken number phrases with digits. A lone "do"/"ek"/"one" is left alone unless a unit follows. */
export function wordsToDigits(text: string): string {
  const toks = text.split(/(\s+)/);
  const out: string[] = [];
  let i = 0;
  while (i < toks.length) {
    if (/^\s*$/.test(toks[i])) { out.push(toks[i]); i++; continue; }
    const words: { i: number; tok: string }[] = [];
    let j = i;
    while (j < toks.length) {
      const tk = toks[j];
      if (/^\s+$/.test(tk)) { j++; continue; }
      const bare = tk.replace(/[,.?!]+$/, "");
      if (wordValue(bare) !== null || multOf(bare) !== undefined || (bare.toLowerCase() === "and" && words.length)) { words.push({ i: j, tok: bare }); if (bare !== tk) { j++; break; } j++; } else break;
    }
    while (words.length && words[words.length - 1].tok.toLowerCase() === "and") words.pop();
    const hasMult = words.some((w) => multOf(w.tok) !== undefined);
    const nextWord = toks.slice(words.length ? words[words.length - 1].i + 1 : i).find((x) => !/^\s+$/.test(x)) ?? "";
    const numericCount = words.filter((w) => wordValue(w.tok) !== null).length;
    const allDigits = words.every((w) => /^\d/.test(w.tok));
    const convert = words.length && !allDigits && (hasMult || numericCount >= 2 || UNIT_AFTER.test(nextWord.replace(/[,.?!]+$/, "")));
    if (!convert) { out.push(toks[i]); i++; continue; }
    let total = 0, cur = 0;
    for (const w of words) {
      const m = multOf(w.tok);
      if (w.tok.toLowerCase() === "and") continue;
      if (m === 100) cur = (cur || 1) * 100;
      else if (m) { total += (cur || 1) * m; cur = 0; }
      else cur += wordValue(w.tok)!;
    }
    const last = words[words.length - 1];
    const trailing = toks[last.i].slice(last.tok.length);
    out.push(String(total + cur) + trailing);
    i = last.i + 1;
  }
  return out.join("");
}

function below100(n: number, lang: Lang) { return lang === "en" ? (n < 20 ? EN_ONES[n] : EN_TENS[Math.floor(n / 10)] + (n % 10 ? "-" + EN_ONES[n % 10] : "")) : HI[n]; }
function below1000(n: number, lang: Lang) {
  const h = Math.floor(n / 100), r = n % 100;
  const hs = h ? `${below100(h, lang)} ${lang === "en" ? "hundred" : "sau"}` : "";
  return [hs, r ? below100(r, lang) : ""].filter(Boolean).join(" ");
}
/** Indian-system words: 118000 → "one lakh eighteen thousand" / "ek lakh atharah hazaar". */
export function indianWords(n: number, lang: Lang): string {
  n = Math.floor(n);
  if (n === 0) return lang === "en" ? "zero" : "shunya";
  const cr = Math.floor(n / 1e7), lk = Math.floor((n % 1e7) / 1e5), th = Math.floor((n % 1e5) / 1e3), rest = n % 1e3;
  const L = lang === "en" ? { cr: "crore", lk: "lakh", th: "thousand" } : { cr: "crore", lk: "lakh", th: "hazaar" };
  return [cr && `${indianWords(cr, lang)} ${L.cr}`, lk && `${below100(lk, lang)} ${L.lk}`, th && `${below100(th, lang)} ${L.th}`, rest && below1000(rest, lang)].filter(Boolean).join(" ");
}
export function rupeesWords(amount: number, lang: Lang): string {
  const r = Math.floor(amount), p = Math.round((amount - r) * 100);
  if (lang === "hi") return `${r.toLocaleString("en-IN")} रुपये${p ? ` ${p} पैसे` : ""}`;
  const rs = `${indianWords(r, lang)} ${lang === "en" ? (r === 1 ? "rupee" : "rupees") : "rupaye"}`;
  return p ? `${rs} ${lang === "en" ? "and" : "aur"} ${indianWords(p, lang)} paise` : rs;
}

/** Display text → speakable text. */
export function speechify(text: string, lang: Lang): string {
  let s = text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\[\d{1,2}\]/g, "")
    .replace(/\*\*/g, "")
    .replace(/[☐•⚠]/g, "")
    .replace(/₹\s?(\d[\d,]*(?:\.\d+)?)\s*(lakh|crore)\b/gi, (_, n, u) => `${n} ${u} ${lang === "en" ? "rupees" : "rupaye"}`)
    .replace(/₹\s?(\d[\d,]*(?:\.\d+)?)/g, (_, n) => rupeesWords(Number(n.replace(/,/g, "")), lang))
    .replace(/(\d+(?:\.\d+)?)\s?%/g, (_, n) => `${n} ${lang === "hi" ? "प्रतिशत" : "percent"}`)
    .replace(/\bGSTR-?\s?(\d+)([A-Z]?)\b/g, (_, d, l) => `G S T R ${d}${l ? " " + l : ""}`)
    .replace(/\bGSTIN\b/g, "G S T I N").replace(/\bCGST\b/g, "C G S T").replace(/\bSGST\b/g, "S G S T").replace(/\bIGST\b/g, "I G S T")
    .replace(/\bTDS\b/g, "T D S").replace(/\bHSN\b/g, "H S N").replace(/\bSAC\b/g, "S A C").replace(/\bROC\b/g, "R O C").replace(/\bMCA\b/g, "M C A")
    .replace(/\bs\.\s?(\d+)/g, (_, d) => `section ${d}`)
    .replace(/\bFY (\d{4})-(\d{2})\b/g, (_, a, b) => `financial year ${a} ${b}`);
  // Smoothing: symbols and asides that make speech engines pause or read punctuation aloud.
  s = s
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .replace(/\be\.g\.\s?/gi, lang === "en" ? "for example, " : "jaise, ")
    .replace(/\bi\.e\.\s?/gi, lang === "en" ? "that is, " : "yaani, ")
    .replace(/\betc\.?/gi, lang === "en" ? "and so on" : "wagairah")
    .replace(/\s?&\s?/g, lang === "en" ? " and " : " aur ")
    .replace(/\s?[→⇒]\s?/g, ", ")
    .replace(/\s?×\s?/g, lang === "en" ? " times " : " guna ")
    .replace(/\s?÷\s?/g, lang === "en" ? " divided by " : " bhaag ")
    .replace(/\s?=\s?/g, lang === "en" ? " equals " : " barabar ")
    .replace(/\s*\(([^()]{1,80})\)/g, ", $1,")
    .replace(/\s+[–—-]\s+/g, ", ")
    .replace(/\s*;\s*/g, ", ")
    .replace(/([A-Za-z])\s?\/\s?([A-Za-z])/g, (_, a, b) => `${a} ${lang === "en" ? "or" : "ya"} ${b}`)
    .replace(/:\s*$/gm, ".")
    .replace(/,\s*([,.!?।])/g, "$1")
    .replace(/([.!?।])\s*,/g, "$1")
    .replace(/\s+/g, " ").trim();
  return s;
}

/**
 * Join short sentences into phrases (up to `max` characters) so the engine speaks with
 * natural pauses instead of stopping and restarting after every sentence.
 */
export function phrases(list: string[], max = 200): string[] {
  const out: string[] = [];
  for (const x of list) {
    const last = out[out.length - 1];
    if (last && last.length + 1 + x.length <= max) out[out.length - 1] = `${last} ${x}`; else out.push(x);
  }
  return out;
}

const FEMALE = /female|woman|neerja|swara|veena|lekha|kiyara|heera|kalpana|aditi|raveena|zira|samantha|susan|hazel|libby|sonia|aria|jenny|google हिन्दी|google uk english female/i;
const MALE = /\bmale\b|prabhat|madhur|rishi|aarav|ravi|hemant|david|mark|daniel|george|guy|ryan|google uk english male/i;

/** Choose the most natural voice the device offers for a BCP-47 language (female voices first, CORE's persona). */
export function pickVoice<V extends { name: string; lang: string; localService?: boolean }>(voices: V[], bcp: string, preferred?: string, gender: "female" | "any" = "female"): V | undefined {
  if (preferred) { const v = voices.find((x) => x.name === preferred); if (v) return v; }
  const norm = (l: string) => l.replace("_", "-").toLowerCase(), want = norm(bcp), base = want.slice(0, 2);
  const score = (v: V) => {
    const l = norm(v.lang), n = v.name;
    let s = l === want ? 100 : l.startsWith(base) ? 40 : -1000;
    if (/natural|neural|online|premium|enhanced|wavenet/i.test(n)) s += 30;
    if (/google/i.test(n)) s += 20;
    if (/neerja|prabhat|swara|madhur|veena|rishi|lekha|kiyara|aarav|heera|kalpana/i.test(n)) s += 15; // well-known Indian voices
    if (/compact|espeak|robot/i.test(n)) s -= 40;
    if (gender === "female") { if (FEMALE.test(n) && !/\bmale\b/i.test(n.replace(/female/i, ""))) s += 25; else if (MALE.test(n)) s -= 35; }
    return s;
  };
  return voices.map((v) => [v, score(v)] as const).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** Sentence split that keeps "Rs. 5" and decimals together; handles । for Hindi. */
export function sentences(text: string): string[] {
  return text.replace(/\s+/g, " ").split(/(?<=[.!?।])\s+(?=[^\s])/).map((x) => x.trim()).filter(Boolean);
}
