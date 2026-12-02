/**
 * Voice commands by meaning, in English, Hinglish and Hindi. Handled locally (no model call).
 */
import type { Lang } from "./nlu";

export type Command =
  | { cmd: "stop" } | { cmd: "correction"; text: string } | { cmd: "mute" } | { cmd: "end" }
  | { cmd: "replay"; lang?: Lang } | { cmd: "rate"; delta: number } | { cmd: "lang"; lang: Lang; repeat: boolean }
  | { cmd: "readTable" } | { cmd: "readSource" } | { cmd: "draftEmail" } | { cmd: "send" } | { cmd: "clientFilings" } | { cmd: "none" };

const clean = (t: string) => t.toLowerCase().replace(/[!?.।,]+/g, " ").replace(/\s+/g, " ").trim();
const LANG: [RegExp, Lang][] = [[/\b(hinglish)\b/, "hi-Latn"], [/\b(hindi)\b|हिंदी|हिन्दी/, "hi"], [/\b(english|angrezi)\b|इंग्लिश|अंग्रेज़ी/, "en"]];

export function parseCommand(raw: string): Command {
  const t = clean(raw);
  if (!t) return { cmd: "none" };
  if (/(voice ?chat|session|baat ?cheet|conversation|वॉइस चैट|बातचीत)\s*(ko\s*)?(khatam|khtm|band|bandh|end|close|stop)|^(end|close|stop) (the )?(voice ?chat|session|conversation)|^(bye|goodbye|alvida|अलविदा)$/.test(t)) return { cmd: "end" };
  if (/\b(mic|mike|microphone|माइक)\s*(ko\s*)?(band|bandh|off|mute|बंद)|^(mute|turn off) (the )?(mic|microphone)/.test(t)) return { cmd: "mute" };
  const stop = t.match(/^(ruko|ruk jao|ruk|bas|stop|chup|wait|ek minute|hold on|रुको|बस|रुक जाओ)\b(.*)$/);
  if (stop) {
    const rest = stop[2].trim().replace(/^(speaking|bolna|karo)\b/, "").trim();
    return rest.split(" ").length >= 3 ? { cmd: "correction", text: raw.replace(/^\s*\S+[,.!]?\s*/, "") } : { cmd: "stop" };
  }
  if (/^stop (speaking|talking)|bolna band|chup (ho )?jao/.test(t)) return { cmd: "stop" };
  const lang = LANG.find(([re]) => re.test(t));
  const repeat = /(repeat|dobara|phir se|fir se|again|ek baar aur|दोबारा|फिर से)/.test(t);
  const explain = /(mein|me|में|in)\s*(samjhao|batao|bataiye|bolo|kaho|repeat|explain|say)|(samjhao|explain|batao|bolo)\s*(in|mein)?\s*(hindi|english|hinglish)/.test(t);
  if (lang && (repeat || explain || /^(ab|now|please)?\s*(in )?(hindi|english|hinglish)( mein| me| please)?$/.test(t))) return { cmd: "lang", lang: lang[1], repeat: true };
  if (repeat && t.split(" ").length <= 5) return { cmd: "replay" };
  if (/(dheere|dhire|slow(ly|er)?|aaram se|धीरे)/.test(t) && /(bolo|bol|speak|talk|padho|please|thoda|zara)/.test(t)) return { cmd: "rate", delta: -0.15 };
  if (/(tez|jaldi|fast(er)?|quick(er|ly)?|तेज़|तेज)/.test(t) && /(bolo|bol|speak|talk|padho|please|thoda|zara)/.test(t)) return { cmd: "rate", delta: 0.15 };
  if (/(table|tabel|breakup|break up)\s*(padh|padho|sunao|read|bolo)|read (out )?(the )?(table|breakup)/.test(t)) return { cmd: "readTable" };
  if (/(source|passage|section)\s*(padh|padho|sunao|read)|read (out )?(the )?(source|passage)/.test(t)) return { cmd: "readSource" };
  if (/(email|e-mail|mail)\s*(ka\s*)?(draft|likho|likh do|bana|banao)|draft (an? |the )?(email|mail)|write (an? )?(email|mail)/.test(t)) return { cmd: "draftEmail" };
  if (/\b(bhej do|bhejo|bhej de|send (it|this|that|the (email|mail|draft))|ise bhej|भेज दो)\b/.test(t)) return { cmd: "send" };
  if (/(client|clients|क्लाइंट).*(pending|filing|filings|due|compliance)|pending filings?/.test(t)) return { cmd: "clientFilings" };
  return { cmd: "none" };
}
