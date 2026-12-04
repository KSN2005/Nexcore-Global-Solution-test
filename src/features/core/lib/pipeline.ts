/**
 * CORE question-to-answer pipeline (deterministic mode).
 * text/voice → language → intent, slots, period → retrieval + applicability → tools →
 * answer in the user's language → claim verification against cited passages → output.
 * No model is called; when a model provider is configured it may only rephrase verified claims.
 */
import { detectIntent, detectLang, extractSlots, resolvePeriod, type Intent, type Lang, type Period, type Slots } from "./nlu";
import { retrieve, type Hit } from "./retrieve";
import { SOURCES, type SourceRecord } from "./sources";
import { emiCalc, gstCalc, numbersIn, rs } from "./tools";
import { wordsToDigits } from "./speech";
import { containsSensitiveSecret, redactSensitiveInput } from "./redact";
import { pricingAnswer, breakdownRows } from "@/features/pricing/lib/assistant";
import type { EngineData } from "@/features/pricing/lib/engine";
import type { PricedService } from "@/features/pricing/lib/types";
import type { InternationalPackage } from "@/config/pricing/international";

export type CalcMemo = { kind: "gst"; base: number; tax: number; total: number; rate: number; mode: "inclusive" | "exclusive"; cgst?: number; sgst?: number; igst?: number; formula: string } | { kind: "emi"; emi: number; total: number; interest: number; months: number; formula: string };
export type CoreState = {
  lang?: Lang; langLocked?: boolean; topic?: Intent; period?: Period; slots?: Slots; pending?: { message: string; slots: Slots }; turns?: number;
  lastMessage?: string; before?: Omit<CoreState, "before">; lastCalc?: CalcMemo; lastSummary?: string
};
export type Citation = { n: number; id: string; title: string; ref: string; url: string; text?: string; docType: string; docNumber?: string; effectiveFrom: string; lastChecked: string; uncertain?: string };
export type Claim = { text: string; cites: number[] };
export type CoreAnswer = {
  kind: Intent | "fallback" | "confirm";
  lang: Lang;
  lead: string;
  claims: Claim[];
  table?: { label: string; value: string; note?: string }[];
  checklist?: string[];
  ask?: string;
  warnings: string[];
  citations: Citation[];
  actions: { label: string; send?: string; href?: string }[];
  speak: string;
  state: CoreState;
  meta: { mode: "deterministic" | "model-rephrased" | "model-explanation"; ms: Record<string, number>; tokens: { input: number; output: number }; sourcesCheckedAt?: string; period: string; model?: string; modelRejected?: string };
};
export type CoreInput = { message: string; state?: CoreState; lang?: Lang; inputMode?: "text" | "voice"; asrConfidence?: number };
export type CoreContext = { now?: Date; store?: SourceRecord[]; pricing?: { services: PricedService[]; data: EngineData; international: InternationalPackage[] } };

type L3 = { en: string; hl: string; hi: string };
const T = (lang: Lang, s: L3) => (lang === "hi" ? s.hi : lang === "hi-Latn" ? s.hl : s.en);
const lakh = (n: number) => (n >= 1e7 ? `₹${+(n / 1e7).toFixed(2)} crore` : n >= 1e5 ? `₹${+(n / 1e5).toFixed(2)} lakh` : `₹${n.toLocaleString("en-IN")}`);

class Draft {
  claims: { text: string; ids: string[]; amounts: number[] }[] = [];
  warnings: string[] = [];
  constructor(public lang: Lang, public hits: Hit[]) { }
  has(id: string) { return this.hits.some((h) => h.passage.id === id && h.applicable); }
  claim(s: L3, ids: string[], amounts: number[] = []) { this.claims.push({ text: T(this.lang, s), ids, amounts }); }
  warn(s: L3) { this.warnings.push(T(this.lang, s)); }
}

/** Every rupee figure in a claim must appear in a cited, applicable passage. Unsupported claims are dropped. */
function finalize(d: Draft) {
  const cites: Citation[] = []; const claims: Claim[] = [];
  // Only passages retrieved AND applicable to the period may support a claim.
  const byId = (pid: string) => { const h = d.hits.find((x) => x.passage.id === pid && x.applicable); return h ? { s: h.source, p: h.passage } : null; };
  for (const c of d.claims) {
    const found = c.ids.map(byId).filter((x): x is NonNullable<ReturnType<typeof byId>> => !!x);
    const supported = c.amounts.every((a) => found.some((f) => numbersIn(f.p.text).includes(a)));
    if (!found.length || !supported) { d.warnings.push(T(d.lang, { en: "One statement was removed because it could not be matched to the official text.", hl: "Ek baat hata di gayi kyunki woh official text se match nahi hui.", hi: "एक बात हटा दी गई क्योंकि वह आधिकारिक पाठ से मेल नहीं खाई।" })); continue; }
    const ns = found.map(({ s, p }) => {
      let c2 = cites.find((x) => x.id === p.id);
      if (!c2) { c2 = { n: cites.length + 1, id: p.id, title: s.title, ref: p.ref, url: s.url, text: p.text, docType: s.docType, docNumber: s.docNumber, effectiveFrom: s.effectiveFrom, lastChecked: s.lastChecked, uncertain: p.uncertain }; cites.push(c2); }
      return c2.n;
    });
    claims.push({ text: c.text, cites: ns });
  }
  for (const c of cites) if (c.uncertain) d.warnings.push(`[${c.n}] ${c.uncertain}`);
  return { claims, citations: cites };
}

// ---------------- topic composers ----------------
function gstRegistration(d: Draft, s: Slots, period: Period): { lead: string; ask?: string; checklist?: string[] } {
  const before2019 = period.to < "2019-04-01";
  const goodsLimitApplies = d.has("n10-op") && !before2019;
  const n10States = ["Arunachal Pradesh", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Puducherry", "Sikkim", "Telangana", "Tripura", "Uttarakhand"];
  const goodsExcepted = s.state && n10States.includes(s.state);
  let lead: string;
  if (s.supplyType === "goods" && goodsLimitApplies && !goodsExcepted) {
    lead = T(d.lang, { en: "If you sell only goods, you need GST registration once your aggregate turnover in the financial year exceeds ₹40 lakh.", hl: "Agar aap sirf goods bechte hain, toh financial year mein aggregate turnover ₹40 lakh se upar jaate hi GST registration lena padega.", hi: "अगर आप केवल माल (goods) बेचते हैं, तो वित्त वर्ष में कुल टर्नओवर ₹40 लाख से ऊपर जाते ही GST रजिस्ट्रेशन लेना होगा।" });
    d.claim({ en: "Suppliers of only goods with aggregate turnover up to ₹40 lakh are exempt from registration (from 1 April 2019), with exceptions.", hl: "Sirf goods supply karne wale, jinka aggregate turnover ₹40 lakh tak hai, registration se exempt hain (1 April 2019 se), kuch exceptions ke saath.", hi: "केवल माल की सप्लाई करने वाले, जिनका कुल टर्नओवर ₹40 लाख तक है, रजिस्ट्रेशन से छूट में हैं (1 अप्रैल 2019 से), कुछ अपवादों के साथ।" }, ["n10-op", "n10-com"], [4e6]);
  } else {
    lead = s.supplyType
      ? T(d.lang, { en: "You need GST registration once your aggregate turnover in the financial year exceeds ₹20 lakh.", hl: "Financial year mein aapka aggregate turnover ₹20 lakh se upar jaate hi GST registration lena padega.", hi: "वित्त वर्ष में आपका कुल टर्नओवर ₹20 लाख से ऊपर जाते ही GST रजिस्ट्रेशन लेना होगा।" })
      : T(d.lang, { en: "The general GST registration limit is ₹20 lakh of aggregate turnover in a financial year; suppliers of only goods get ₹40 lakh in most States.", hl: "General rule: financial year mein aggregate turnover ₹20 lakh se zyada ho toh GST registration lena hota hai. Sirf goods bechne walon ke liye zyaadatar States mein limit ₹40 lakh hai.", hi: "सामान्य नियम: वित्त वर्ष में कुल टर्नओवर ₹20 लाख से ज़्यादा हो तो GST रजिस्ट्रेशन लेना होता है। केवल माल बेचने वालों के लिए ज़्यादातर राज्यों में सीमा ₹40 लाख है।" });
    d.claim({ en: "Every supplier must register in the State from where taxable supplies are made once aggregate turnover in a financial year exceeds ₹20 lakh.", hl: "Har supplier ko us State mein register karna hota hai jahan se taxable supply hoti hai, jab financial year ka aggregate turnover ₹20 lakh se zyada ho.", hi: "हर सप्लायर को उस राज्य में रजिस्टर करना होता है जहाँ से कर योग्य सप्लाई होती है, जब वित्त वर्ष का कुल टर्नओवर ₹20 लाख से ज़्यादा हो।" }, ["s22-1"], [2e6]);
    if (!s.supplyType && goodsLimitApplies) d.claim({ en: "For suppliers of only goods the exemption limit is ₹40 lakh, except in the States listed in the notification and for compulsory registrations.", hl: "Sirf goods walon ke liye exemption limit ₹40 lakh hai, notification mein diye States aur compulsory registration wale cases chhodkar.", hi: "केवल माल वालों के लिए छूट सीमा ₹40 लाख है, अधिसूचना में दिए राज्यों और अनिवार्य रजिस्ट्रेशन वाले मामलों को छोड़कर।" }, ["n10-op", "n10-iii"], [4e6]);
    if (s.supplyType === "goods" && before2019) d.warn({ en: `For ${period.label}, the ₹40 lakh goods exemption was not yet in force (it started on 1 April 2019).`, hl: `${period.label} ke liye ₹40 lakh wali goods exemption lagu nahi thi (yeh 1 April 2019 se shuru hui).`, hi: `${period.label} के लिए ₹40 लाख वाली माल छूट लागू नहीं थी (यह 1 अप्रैल 2019 से शुरू हुई)।` });
    if (goodsExcepted && s.supplyType === "goods") d.claim({ en: `The ₹40 lakh exemption does not cover intra-State supplies in ${s.state}, as the notification was issued.`, hl: `${s.state} mein intra-State supply par ₹40 lakh wali exemption lagu nahi hoti (notification ke original text ke hisaab se).`, hi: `${s.state} में राज्य के भीतर सप्लाई पर ₹40 लाख वाली छूट लागू नहीं होती (अधिसूचना के मूल पाठ के अनुसार)।` }, ["n10-iii"]);
  }
  if (d.has("s22-p1")) d.claim({ en: "From the special category States the limit is ₹10 lakh, and the Government may raise it up to ₹20 lakh by notification.", hl: "Special category States se supply karne walon ki limit ₹10 lakh hai; Government notification se ise ₹20 lakh tak badha sakti hai.", hi: "विशेष श्रेणी राज्यों से सप्लाई करने वालों की सीमा ₹10 लाख है; सरकार अधिसूचना से इसे ₹20 लाख तक बढ़ा सकती है।" }, ["s22-p1", "s22-p2"], [1e6, 2e6]);
  if (d.has("n10-op")) d.claim({ en: "Some persons must register even below these limits (compulsory registration under section 24).", hl: "Kuch logon ko in limits se kam turnover par bhi register karna padta hai (section 24 ke compulsory registration cases).", hi: "कुछ लोगों को इन सीमाओं से कम टर्नओवर पर भी रजिस्टर करना होता है (धारा 24 के अनिवार्य रजिस्ट्रेशन मामले)।" }, ["n10-op"]);
  d.warn({ en: "State-specific changes after these notifications, and which States are 'special category' for your case, have not been verified yet.", hl: "In notifications ke baad State-wise badlav, aur aapka State 'special category' hai ya nahi, abhi verify nahi hua hai.", hi: "इन अधिसूचनाओं के बाद राज्य-वार बदलाव, और आपका राज्य 'विशेष श्रेणी' में है या नहीं, अभी सत्यापित नहीं हुआ है।" });
  if (s.turnover !== undefined && s.supplyType) {
    const limit = s.supplyType === "goods" && goodsLimitApplies && !goodsExcepted ? 4e6 : 2e6;
    lead += " " + (s.turnover > limit
      ? T(d.lang, { en: `At ${lakh(s.turnover)} you are above that limit, so registration is needed.`, hl: `${lakh(s.turnover)} turnover par aap limit se upar hain, isliye registration chahiye.`, hi: `${lakh(s.turnover)} टर्नओवर पर आप सीमा से ऊपर हैं, इसलिए रजिस्ट्रेशन चाहिए।` })
      : T(d.lang, { en: `At ${lakh(s.turnover)} you are within the limit, unless a compulsory-registration case applies.`, hl: `${lakh(s.turnover)} turnover par aap limit ke andar hain, jab tak koi compulsory registration wala case na ho.`, hi: `${lakh(s.turnover)} टर्नओवर पर आप सीमा के भीतर हैं, जब तक कोई अनिवार्य रजिस्ट्रेशन वाला मामला न हो।` }));
  }
  const ask = !s.supplyType
    ? T(d.lang, { en: "Do you supply only goods, or services too? And from which State?", hl: "Aap sirf goods supply karte hain ya services bhi? Aur kis State se?", hi: "आप केवल माल सप्लाई करते हैं या सेवाएँ भी? और किस राज्य से?" })
    : !s.state ? T(d.lang, { en: "Which State do you supply from?", hl: "Aap kis State se supply karte hain?", hi: "आप किस राज्य से सप्लाई करते हैं?" }) : undefined;
  return { lead, ask };
}

function gstLateFee(d: Draft, s: Slots, period: Period): { lead: string; ask?: string } {
  const capRows: Record<string, number> = { nil: 250, "upto1.5cr": 1000, "1.5to5cr": 2500 };
  const n19 = d.has("n19-table") && period.to >= "2021-06-01";
  d.claim({ en: "Under the Act, the late fee is ₹100 for every day of delay, up to a maximum of ₹5,000 (central tax).", hl: "Act ke hisaab se late fee har din ki deri ke liye ₹100 hai, maximum ₹5,000 tak (central tax).", hi: "अधिनियम के अनुसार लेट फीस हर दिन की देरी के लिए ₹100 है, अधिकतम ₹5,000 तक (केंद्रीय कर)।" }, ["s47-1"], [100, 5000]);
  let lead: string;
  if (n19 && (!s.returnForm || s.returnForm === "GSTR-3B")) {
    d.claim({ en: "For GSTR-3B from the June 2021 tax period, Notification 19/2021 waives late fee above a cap: ₹250 if central tax payable is nil, ₹1,000 for turnover up to ₹1.5 crore, ₹2,500 for turnover above ₹1.5 crore and up to ₹5 crore.", hl: "GSTR-3B ke liye June 2021 tax period se, Notification 19/2021 ek cap se upar ki late fee maaf karta hai: central tax nil ho toh ₹250, turnover ₹1.5 crore tak ho toh ₹1,000, ₹1.5 crore se ₹5 crore tak ho toh ₹2,500.", hi: "GSTR-3B के लिए जून 2021 कर अवधि से, अधिसूचना 19/2021 एक सीमा से ऊपर की लेट फीस माफ़ करती है: केंद्रीय कर शून्य हो तो ₹250, टर्नओवर ₹1.5 करोड़ तक ₹1,000, ₹1.5 से ₹5 करोड़ तक ₹2,500।" }, ["n19-scope", "n19-table"], [250, 1000, 2500, 1.5e7, 5e7]);
    const cap = s.turnoverClass ? capRows[s.turnoverClass] : undefined;
    lead = cap !== undefined
      ? T(d.lang, { en: `For your GSTR-3B, the central-tax late fee is capped at ₹${cap.toLocaleString("en-IN")} per return.`, hl: `Aapke GSTR-3B par central-tax late fee ki maximum limit ₹${cap.toLocaleString("en-IN")} per return hai.`, hi: `आपके GSTR-3B पर केंद्रीय कर की लेट फीस की अधिकतम सीमा ₹${cap.toLocaleString("en-IN")} प्रति रिटर्न है।` })
      : T(d.lang, { en: "For a late GSTR-3B, the central-tax late fee is capped at ₹250, ₹1,000 or ₹2,500 depending on your case.", hl: "Late GSTR-3B par central-tax late fee aapke case ke hisaab se ₹250, ₹1,000 ya ₹2,500 tak capped hai.", hi: "देर से GSTR-3B पर केंद्रीय कर की लेट फीस आपके मामले के अनुसार ₹250, ₹1,000 या ₹2,500 तक सीमित है।" });
    if (s.turnoverClass === "above5cr") d.warn({ en: "The notification's table does not cover turnover above ₹5 crore; check the applicable notification before relying on a figure.", hl: "Notification ki table ₹5 crore se upar ke turnover ko cover nahi karti; figure pe bharosa karne se pehle applicable notification check karein.", hi: "अधिसूचना की तालिका ₹5 करोड़ से ऊपर के टर्नओवर को कवर नहीं करती; किसी आंकड़े पर भरोसा करने से पहले लागू अधिसूचना जाँचें।" });
  } else {
    lead = T(d.lang, { en: "The Act sets a late fee of ₹100 per day, up to ₹5,000 (central tax); notifications may reduce it for specific returns and periods.", hl: "Act mein late fee ₹100 per day hai, maximum ₹5,000 (central tax); notifications specific returns aur periods ke liye ise kam kar sakti hain.", hi: "अधिनियम में लेट फीस ₹100 प्रति दिन है, अधिकतम ₹5,000 (केंद्रीय कर); अधिसूचनाएँ विशिष्ट रिटर्न और अवधि के लिए इसे कम कर सकती हैं।" });
    if (period.to < "2021-06-01") d.warn({ en: `Waivers that applied in ${period.label} have not been ingested yet.`, hl: `${period.label} mein lagu waivers abhi ingest nahi hue hain.`, hi: `${period.label} में लागू छूट अभी शामिल नहीं की गई हैं।` });
  }
  d.warn({ en: "The State/UT tax late fee is charged separately, and the reduced per-day amounts have not been verified here yet.", hl: "State/UT tax ki late fee alag se lagti hai, aur kam kiye gaye per-day amounts abhi yahan verify nahi hue hain.", hi: "राज्य/केंद्र शासित कर की लेट फीस अलग से लगती है, और घटाई गई प्रति-दिन राशि अभी यहाँ सत्यापित नहीं हुई है।" });
  const ask = !s.turnoverClass ? T(d.lang, { en: "Was the tax payable in that return nil? If not, what was your turnover last financial year?", hl: "Us return mein tax payable nil tha? Agar nahi, toh pichhle financial year ka turnover kitna tha?", hi: "क्या उस रिटर्न में देय कर शून्य था? अगर नहीं, तो पिछले वित्त वर्ष का टर्नओवर कितना था?" }) : undefined;
  return { lead, ask };
}

// ---------------- pipeline ----------------
export function runCore(input: CoreInput, ctx: CoreContext = {}): CoreAnswer {
  const t0 = Date.now(); const ms: Record<string, number> = {};
  const now = ctx.now ?? new Date();
  const store = ctx.store ?? SOURCES;
  const prev = input.state ?? {};
  const rawMessage = input.message.trim().slice(0, 2000);
  const red = redactSensitiveInput(wordsToDigits(rawMessage));
  const message = red.sanitized;
  const lang: Lang = input.lang ?? (prev.langLocked ? prev.lang! : detectLang(message, prev.lang));
  if (containsSensitiveSecret(rawMessage)) {
    const blockedText = T(lang, {
      en: "Please don't share OTPs, passwords, PINs, card details or API keys here. NexCore will never ask for them.",
      hl: "Kripya OTP, password, PIN, card details ya API keys yahan share na karein. NexCore kabhi bhi yeh details nahi maangta.",
      hi: "कृपया यहाँ OTP, पासवर्ड, PIN, कार्ड विवरण या API कुंजी साझा न करें। NexCore कभी भी ये जानकारी नहीं माँगता।",
    });
    return {
      kind: "fallback",
      lang,
      lead: blockedText,
      claims: [],
      warnings: [],
      citations: [],
      actions: [{ label: T(lang, { en: "Talk to an expert", hl: "Expert se baat karein", hi: "विशेषज्ञ से बात करें" }), href: "/contact#enquire" }],
      speak: blockedText,
      state: { ...prev, lang },
      meta: { mode: "deterministic", ms: { total: Date.now() - t0 }, tokens: { input: 0, output: 0 }, period: "Current" },
    };
  }
  let intent = detectIntent(message, prev.topic);
  const period = resolvePeriod(message, now, prev.period);
  let slots = extractSlots(message, intent === prev.topic || intent === "example" || intent === "confirm_yes" ? prev.slots : {});
  ms.understand = Date.now() - t0;

  // confirmation of spoken numbers
  if (intent === "confirm_yes" && prev.pending) { slots = prev.pending.slots; intent = detectIntent(prev.pending.message); }
  const base = (kind: CoreAnswer["kind"], lead: string, extra: Partial<CoreAnswer> = {}): CoreAnswer => {
    const state: CoreState = { lang, langLocked: input.lang ? true : prev.langLocked, topic: ["greeting", "thanks", "other", "confirm_no", "example"].includes(kind) ? prev.topic : (kind as Intent), period: period.explicit ? period : prev.period, slots, turns: (prev.turns ?? 0) + 1, ...(extra.state ?? {}) };
    if (!["greeting", "thanks", "confirm", "fallback"].includes(kind)) {
      const { before: _drop, ...snap } = prev; void _drop;
      Object.assign(state, { lastMessage: message, before: snap, lastSummary: [lead, ...(extra.claims ?? []).map((c) => c.text)].join(" ") });
      if (!extra.state?.lastCalc && kind !== "gst_calc" && kind !== "emi") state.lastCalc = undefined;
    }
    const all = extra.speak ?? [lead, ...(extra.claims ?? []).map((c) => c.text), extra.ask ?? ""].join(" ");
    ms.total = Date.now() - t0;
    return {
      kind, lang, lead, claims: [], warnings: [], citations: [], actions: [], ...extra, state,
      speak: all.replace(/https?:\/\/\S+/g, "").replace(/\[\d+\]/g, "").replace(/\s+/g, " ").trim(),
      meta: { mode: "deterministic", ms, tokens: { input: 0, output: 0 }, period: period.label, ...(extra.meta ?? {}) }
    };
  };

  if (intent === "greeting") return base("greeting", T(lang, { en: "Hello! Ask me about GST, tax, company compliance or Nexcore's services. You can type or use the mic.", hl: "Namaste! GST, tax, company compliance ya Nexcore ki services ke baare mein poochiye. Type kijiye ya mic use kijiye.", hi: "नमस्ते! GST, टैक्स, कंपनी अनुपालन या Nexcore की सेवाओं के बारे में पूछिए। टाइप करें या माइक का उपयोग करें।" }));
  if (intent === "thanks") return base("thanks", T(lang, { en: "You're welcome. Anything else?", hl: "Koi baat nahi. Aur kuch?", hi: "कोई बात नहीं। और कुछ?" }));
  if (intent === "confirm_no" && prev.pending) return base("confirm", T(lang, { en: "No problem. Please type the amount and rate.", hl: "Koi baat nahi. Amount aur rate type kar dijiye.", hi: "कोई बात नहीं। राशि और दर टाइप कर दीजिए।" }), { state: { pending: undefined } });

  // voice: confirm numbers before a calculation
  const needsConfirm = (intent === "gst_calc" || intent === "emi") && input.inputMode === "voice" && (input.asrConfidence ?? 0) < 0.85;
  if (needsConfirm) {
    const parts = [slots.amount !== undefined && rs(Math.round(slots.amount * 100)), slots.rate !== undefined && `${slots.rate}%`, slots.years !== undefined && `${slots.years} ${T(lang, { en: "years", hl: "saal", hi: "साल" })}`].filter(Boolean).join(", ");
    return base("confirm", T(lang, { en: `I heard: ${parts}. Is that right?`, hl: `Maine suna: ${parts}. Sahi hai?`, hi: `मैंने सुना: ${parts}। सही है?` }),
      { actions: [{ label: T(lang, { en: "Yes", hl: "Haan", hi: "हाँ" }), send: "yes" }, { label: T(lang, { en: "No, I'll type it", hl: "Nahi, type karta hoon", hi: "नहीं, टाइप करूँगा" }), send: "no" }], state: { pending: { message, slots } } });
  }

  const wantsExample = intent === "example";
  if (wantsExample) intent = prev.topic ?? "other";

  if (intent === "gst_calc") {
    if (slots.amount === undefined || slots.rate === undefined) return base("gst_calc", T(lang, { en: "Tell me the amount and the GST rate (for example: ₹10,000 at 18%), and whether GST is included in the amount.", hl: "Amount aur GST rate bataiye (jaise ₹10,000 par 18%), aur kya GST amount mein already shamil hai?", hi: "राशि और GST दर बताइए (जैसे ₹10,000 पर 18%), और क्या GST राशि में पहले से शामिल है?" }), { ask: "" });
    const mode = slots.mode ?? "exclusive";
    const r = gstCalc(slots.amount, slots.rate, mode, slots.interstate);
    const memo: CalcMemo = { kind: "gst", base: r.base, tax: r.tax, total: r.total, rate: r.rate, mode: r.mode, cgst: r.cgst, sgst: r.sgst, igst: r.igst, formula: r.formula };
    const out = calcAnswer(memo, lang, slots.amount);
    return base("gst_calc", out.lead, { ...out, state: { lastCalc: memo } });
  }

  if (intent === "emi") {
    const months = slots.months ?? (slots.years ? Math.round(slots.years * 12) : undefined);
    if (slots.amount === undefined || slots.rate === undefined || !months) return base("emi", T(lang, { en: "For EMI I need the loan amount, the interest rate per year and the tenure.", hl: "EMI ke liye loan amount, saalana interest rate aur tenure bataiye.", hi: "EMI के लिए ऋण राशि, वार्षिक ब्याज दर और अवधि बताइए।" }));
    const r = emiCalc(slots.amount, slots.rate, months);
    const memo: CalcMemo = { kind: "emi", emi: r.emi, total: r.total, interest: r.interest, months: r.months, formula: r.formula };
    const out = calcAnswer(memo, lang);
    return base("emi", out.lead, { ...out, state: { lastCalc: memo } });
  }

  if (intent === "pricing" && ctx.pricing) {
    const a = pricingAnswer(message, ctx.pricing, now);
    if (a) {
      const lead = lang === "en" ? a.text : a.priceApproved
        ? T(lang, { en: "", hl: `${a.service?.name ?? "Service"}: government fee aur Nexcore ki professional fee alag-alag dikhayi gayi hain.`, hi: `${a.service?.name ?? "सेवा"}: सरकारी फीस और Nexcore की प्रोफेशनल फीस अलग-अलग दिखाई गई हैं।` })
        : T(lang, { en: "", hl: `${a.service?.name ?? "Service"}: Contact for pricing. Sahi fees verification ke baad quote mein confirm ki jaati hain.`, hi: `${a.service?.name ?? "सेवा"}: मूल्य जानने के लिए संपर्क करें। सटीक फीस सत्यापन के बाद कोटेशन में बताई जाती है।` });
      return base("pricing", lead, {
        table: a.breakdown ? breakdownRows(a.breakdown, a.priceApproved ?? false) : undefined, checklist: a.bullets,
        warnings: !a.priceApproved || (a.breakdown && a.breakdown.status !== "verified") ? (a.breakdown?.warnings ?? []) : [],
        ask: a.ask?.length ? T(lang, { en: `To make this exact, tell me: ${a.ask.join(", ")}.`, hl: `Exact figure ke liye bataiye: ${a.ask.join(", ")}.`, hi: `सटीक आंकड़े के लिए बताइए: ${a.ask.join(", ")}।` }) : undefined,
        actions: a.service ? [{ label: T(lang, { en: "Open price calculator", hl: "Price calculator kholein", hi: "मूल्य कैलकुलेटर खोलें" }), href: `/transparent-pricing?service=${a.service.slug}#calculator` }, { label: T(lang, { en: "Request a quote", hl: "Quote mangwaayein", hi: "कोटेशन मँगवाएँ" }), href: "/contact#enquire" }] : []
      });
    }
  }

  if (intent === "roc_new_company") {
    return base("roc_new_company", T(lang, { en: "A new company has several first-year MCA filings. I can't give due dates yet because MCA sources aren't connected to CORE; a Nexcore professional will confirm them.", hl: "Nayi company ke pehle saal mein kuch MCA filings hoti hain. Due dates abhi nahi bata sakta kyunki MCA sources CORE se connect nahi hue hain; Nexcore professional confirm karenge.", hi: "नई कंपनी के पहले साल में कुछ MCA फाइलिंग होती हैं। नियत तिथियाँ अभी नहीं बता सकता क्योंकि MCA स्रोत CORE से नहीं जुड़े हैं; Nexcore विशेषज्ञ पुष्टि करेंगे।" }), {
      ask: T(lang, { en: "What is the exact date of incorporation, and is it a private limited company, OPC or LLP?", hl: "Incorporation ki exact date kya hai, aur yeh private limited, OPC ya LLP hai?", hi: "निगमन की सटीक तारीख क्या है, और यह प्राइवेट लिमिटेड, OPC या LLP है?" }),
      checklist: [T(lang, { en: "Certificate of incorporation (date, CIN)", hl: "Certificate of incorporation (date, CIN)", hi: "निगमन प्रमाणपत्र (तारीख, CIN)" }), T(lang, { en: "Bank account and subscription money proof", hl: "Bank account aur share capital jama hone ka proof", hi: "बैंक खाता और शेयर पूंजी जमा का प्रमाण" }), T(lang, { en: "Auditor's details and consent", hl: "Auditor ki details aur consent", hi: "ऑडिटर का विवरण और सहमति" }), T(lang, { en: "Registered office proof", hl: "Registered office ka proof", hi: "पंजीकृत कार्यालय का प्रमाण" })],
      warnings: [T(lang, { en: "Not verified against MCA: due dates and form applicability are not shown.", hl: "MCA se verify nahi: due dates aur forms ki applicability nahi dikhayi gayi.", hi: "MCA से सत्यापित नहीं: नियत तिथियाँ और फॉर्म की प्रयोज्यता नहीं दिखाई गई।" })],
      actions: [{ label: "INC-20A", href: "/transparent-pricing?service=inc-20a#calculator" }, { label: "ADT-1", href: "/transparent-pricing?service=adt-1#calculator" }, { label: T(lang, { en: "Talk to an expert", hl: "Expert se baat karein", hi: "विशेषज्ञ से बात करें" }), href: "/contact#enquire" }]
    });
  }

  if (intent === "gst_registration" || intent === "gst_late_fee") {
    const t1 = Date.now();
    const hits = retrieve(message + " " + (intent === "gst_registration" ? "registration aggregate turnover" : "late fee section 47 GSTR-3B"), intent === "gst_registration" ? "gst_registration" : "gst_late_fee", period, store, 12);
    ms.retrieve = Date.now() - t1;
    const d = new Draft(lang, hits);
    if (!hits.length) return base(intent, T(lang, { en: "I couldn't find an official source for this yet, so I won't guess.", hl: "Iske liye abhi official source nahi mila, isliye main guess nahi karunga.", hi: "इसके लिए अभी आधिकारिक स्रोत नहीं मिला, इसलिए मैं अनुमान नहीं लगाऊँगा।" }));
    const r = intent === "gst_registration" ? gstRegistration(d, slots, period) : gstLateFee(d, slots, period);
    if (wantsExample) { const ex = exampleFor(intent, lang); if (ex) r.lead = ex; r.ask = undefined; }
    const f = finalize(d);
    const checked = [...new Set(f.citations.map((c) => c.lastChecked))].sort()[0];
    if (period.explicit) d.warnings.unshift(T(lang, { en: `Answer for ${period.label}.`, hl: `Yeh jawab ${period.label} ke liye hai.`, hi: `यह उत्तर ${period.label} के लिए है।` }));
    return base(intent, r.lead, {
      claims: f.claims, citations: f.citations, ask: r.ask, warnings: d.warnings,
      actions: intent === "gst_registration"
        ? [{ label: T(lang, { en: "Give an example", hl: "Iska example do", hi: "उदाहरण दीजिए" }), send: T(lang, { en: "give an example", hl: "iska example do", hi: "उदाहरण दीजिए" }) }, { label: T(lang, { en: "GST registration price", hl: "GST registration ki fees", hi: "GST रजिस्ट्रेशन की फीस" }), href: "/transparent-pricing?service=gst-registration#calculator" }]
        : [{ label: T(lang, { en: "GSTR-3B filing price", hl: "GSTR-3B filing ki fees", hi: "GSTR-3B फाइलिंग की फीस" }), href: "/transparent-pricing?service=gstr-3b#calculator" }],
      meta: { mode: "deterministic", ms, tokens: { input: 0, output: 0 }, sourcesCheckedAt: checked, period: period.label }
    });
  }

  return base("fallback", "");
}

/** Worked example for the last topic ("iska example do"). */
export function exampleFor(topic: Intent | undefined, lang: Lang): string | null {
  if (topic === "gst_registration") return T(lang, { en: "Example: a Delhi consultant (services) with ₹25 lakh turnover this year must register; a trader selling only goods in Haryana with ₹35 lakh turnover is within the ₹40 lakh exemption unless a compulsory-registration case applies.", hl: "Example: Delhi ka ek consultant (services) jiska is saal turnover ₹25 lakh hai, use registration lena padega; Haryana ka ek trader jo sirf goods bechta hai aur turnover ₹35 lakh hai, woh ₹40 lakh exemption ke andar hai, jab tak compulsory registration wala case na ho.", hi: "उदाहरण: दिल्ली का एक कंसल्टेंट (सेवाएँ) जिसका इस साल टर्नओवर ₹25 लाख है, उसे रजिस्ट्रेशन लेना होगा; हरियाणा का एक व्यापारी जो केवल माल बेचता है और टर्नओवर ₹35 लाख है, वह ₹40 लाख की छूट के भीतर है, जब तक अनिवार्य रजिस्ट्रेशन वाला मामला न हो।" });
  if (topic === "gst_late_fee") return T(lang, { en: "Example: a business with ₹1 crore turnover last year files June's GSTR-3B 30 days late. The Act alone would allow up to ₹3,000 (₹100 × 30), but the notification caps the central-tax late fee for this case at ₹1,000.", hl: "Example: pichhle saal ₹1 crore turnover wala business June ka GSTR-3B 30 din late file karta hai. Sirf Act se ₹3,000 tak (₹100 × 30) ban sakta tha, lekin notification is case mein central-tax late fee ₹1,000 par cap karta hai.", hi: "उदाहरण: पिछले साल ₹1 करोड़ टर्नओवर वाला व्यवसाय जून का GSTR-3B 30 दिन देर से फाइल करता है। केवल अधिनियम से ₹3,000 तक (₹100 × 30) बन सकता था, लेकिन अधिसूचना इस मामले में केंद्रीय कर लेट फीस ₹1,000 पर सीमित करती है।" });
  return null;
}

/** Calculation answers from a stored result: used for new results and for "repeat in English" without recalculating. */
export function calcAnswer(m: CalcMemo, lang: Lang, amount?: number): Pick<CoreAnswer, "lead" | "table" | "warnings" | "actions" | "speak"> {
  if (m.kind === "emi") {
    return {
      lead: T(lang, { en: `Your EMI is ${rs(m.emi)} a month for ${m.months} months.`, hl: `Aapki EMI ${rs(m.emi)} har mahine hogi, ${m.months} mahine ke liye.`, hi: `आपकी EMI ${rs(m.emi)} प्रति माह होगी, ${m.months} महीनों के लिए।` }),
      speak: T(lang, { en: `Your EMI is ${rs(m.emi)} a month. Total interest is ${rs(m.interest)}.`, hl: `Aapki EMI ${rs(m.emi)} mahina hogi. Kul byaaj ${rs(m.interest)} hoga.`, hi: `आपकी EMI ${rs(m.emi)} प्रति माह होगी। कुल ब्याज ${rs(m.interest)} होगा।` }),
      table: [{ label: "EMI", value: rs(m.emi) }, { label: T(lang, { en: "Total interest", hl: "Kul byaaj", hi: "कुल ब्याज" }), value: rs(m.interest) }, { label: T(lang, { en: "Total payment", hl: "Kul bhugtaan", hi: "कुल भुगतान" }), value: rs(m.total), note: m.formula }],
      warnings: [], actions: [],
    };
  }
  const table = [
    { label: T(lang, { en: "Taxable value", hl: "Taxable value", hi: "कर योग्य मूल्य" }), value: rs(m.base) },
    ...(m.igst !== undefined ? [{ label: `IGST (${m.rate}%)`, value: rs(m.igst) }] : [{ label: `CGST (${m.rate / 2}%)`, value: rs(m.cgst!) }, { label: `SGST (${m.rate / 2}%)`, value: rs(m.sgst!) }]),
    { label: T(lang, { en: "Total GST", hl: "Total GST", hi: "कुल GST" }), value: rs(m.tax) },
    { label: T(lang, { en: "Invoice total", hl: "Invoice total", hi: "इनवॉइस कुल" }), value: rs(m.total), note: m.formula },
  ];
  const inc = m.mode === "inclusive";
  const lead = inc
    ? T(lang, { en: `${rs(m.total)} including ${m.rate}% GST = ${rs(m.base)} + ${rs(m.tax)} GST.`, hl: `${rs(m.total)} mein ${m.rate}% GST shamil hai: ${rs(m.base)} + ${rs(m.tax)} GST.`, hi: `${rs(m.total)} में ${m.rate}% GST शामिल है: ${rs(m.base)} + ${rs(m.tax)} GST।` })
    : T(lang, { en: `${rs(m.base)} + ${m.rate}% GST (${rs(m.tax)}) = ${rs(m.total)}.`, hl: `${rs(m.base)} + ${m.rate}% GST (${rs(m.tax)}) = ${rs(m.total)}.`, hi: `${rs(m.base)} + ${m.rate}% GST (${rs(m.tax)}) = ${rs(m.total)}।` });
  const speak = inc
    ? T(lang, { en: `The GST in this amount is ${rs(m.tax)}. The taxable value is ${rs(m.base)}.`, hl: `Is amount mein GST ${rs(m.tax)} hai. Taxable value ${rs(m.base)} hai.`, hi: `इस राशि में GST ${rs(m.tax)} है। कर योग्य मूल्य ${rs(m.base)} है।` })
    : T(lang, { en: `GST is ${rs(m.tax)}, so the total is ${rs(m.total)}.`, hl: `GST ${rs(m.tax)} hai, total ${rs(m.total)} hoga.`, hi: `GST ${rs(m.tax)} है, कुल ${rs(m.total)} होगा।` });
  const amt = amount ?? (inc ? m.total : m.base) / 100;
  return {
    lead, speak, table,
    warnings: [T(lang, { en: "The correct GST rate depends on the goods or service (HSN/SAC); this calculation uses the rate you gave.", hl: "Sahi GST rate goods/service ke HSN/SAC par depend karta hai; yeh calculation aapke diye rate par hai.", hi: "सही GST दर माल/सेवा के HSN/SAC पर निर्भर करती है; यह गणना आपकी दी गई दर पर है।" })],
    actions: [{ label: T(lang, { en: inc ? "Add GST instead" : "Treat amount as GST-inclusive", hl: inc ? "GST jodkar dikhao" : "Amount mein GST shamil maano", hi: inc ? "GST जोड़कर दिखाएँ" : "राशि में GST शामिल मानें" }), send: inc ? `${amt} ${m.rate}% gst add` : `${amt} ${m.rate}% gst inclusive` }, { label: T(lang, { en: "Open GST calculator", hl: "GST calculator kholein", hi: "GST कैलकुलेटर खोलें" }), href: "/calculators/gst-calculator" }]
  };
}

/** "Ab English mein repeat karo": the latest answer in another language. Calculations are re-worded from the stored result, not recalculated. */
export function repeatLast(state: CoreState, lang: Lang, ctx: CoreContext = {}): CoreAnswer | null {
  const ms = { total: 0 };
  if (state.lastCalc) {
    const out = calcAnswer(state.lastCalc, lang);
    return {
      kind: state.lastCalc.kind === "gst" ? "gst_calc" : "emi", lang, claims: [], citations: [], ...out, warnings: out.warnings ?? [], actions: out.actions ?? [],
      state: { ...state, lang, langLocked: true }, speak: out.speak!, meta: { mode: "deterministic", ms, tokens: { input: 0, output: 0 }, period: state.period?.label ?? "" }
    };
  }
  if (!state.lastMessage) return null;
  const a = runCore({ message: state.lastMessage, state: state.before, lang }, ctx);
  return { ...a, state: { ...a.state, langLocked: true } };
}

/** Email draft from the current conversation, for review. Never sent automatically. */
export function draftEmail(state: CoreState, lang: Lang): { subject: string; body: string } | null {
  if (!state.lastSummary) return null;
  const subject = T(lang, { en: "Summary of our discussion", hl: "Hamari baatcheet ka summary", hi: "हमारी बातचीत का सारांश" });
  const body = T(lang, { en: `Dear Client,\n\nAs discussed:\n${state.lastSummary}\n\nPlease confirm the details before we proceed.\n\nRegards,\nNexcore Global Solution Private Limited`, hl: `Namaste,\n\nJaisa baat hui:\n${state.lastSummary}\n\nAage badhne se pehle details confirm kar dijiye.\n\nRegards,\nNexcore Global Solution Private Limited`, hi: `नमस्ते,\n\nजैसी बात हुई:\n${state.lastSummary}\n\nआगे बढ़ने से पहले विवरण की पुष्टि कर दीजिए।\n\nसादर,\nNexcore Global Solution Private Limited` });
  return { subject, body };
}
