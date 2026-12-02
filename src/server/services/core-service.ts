/**
 * CORE in demo mode: routes the question to a specialist agent and answers only
 * with real catalogue search results. It never claims to be AI-written.
 * Live OpenAI tool calling arrives in Phase 6.
 */
import { pricingAnswer, type PricingAnswer } from "@/features/pricing/lib/assistant";
import type { EngineData } from "@/features/pricing/lib/engine";
import type { PricedService } from "@/features/pricing/lib/types";
import type { InternationalPackage } from "@/config/pricing/international";

export const CORE_AGENTS = {
  finance: { name: "CORE Finance", re: /\b(emi|loan|sip|interest|invest|profit|margin|calculat|cfo|mis|accounts?|bookkeep)/i },
  compliance: { name: "CORE Compliance", re: /\b(gst|roc|tds|itr|income tax|return|notice|deadline|compliance|mca|payroll)/i },
  sales: { name: "CORE Sales", re: /\b(price|cost|quote|quotation|package|fee|charges)/i },
  business: { name: "CORE Business", re: /\b(register|registration|company|llp|startup|trademark|licen[cs]e|iec|fssai|msme|udyam)/i },
  technology: { name: "CORE Technology", re: /\b(website|software|app|crm|erp|portal|saas|api)/i },
  creative: { name: "CORE Creative", re: /\b(logo|brand|design|print|card|brochure|letterhead|banner|packaging)/i },
  documents: { name: "CORE Documents", re: /\b(document|checklist|papers?|upload)/i },
} as const;

const BLOCKED = /\b(otp|password|passcode|pin|cvv|card number|aadhaar number)\b/i;
const STOP = new Set("the a an for to my i need want how do what is of and in me can you with help get about on our we".split(" "));

export type CoreReply = {
  mode: "demo"; agent: string; text: string; escalate: boolean; disclaimer: string;
  services: { slug: string; name: string; division: string; regulated: boolean }[];
  pricing?: PricingAnswer;
};

export function routeAgent(message: string) {
  for (const a of Object.values(CORE_AGENTS)) if (a.re.test(message)) return a.name;
  return "CORE Support";
}
export function keywords(message: string) {
  return message.toLowerCase().match(/[a-z0-9]+/g)?.filter((w) => w.length > 1 && !STOP.has(w)).slice(0, 6) ?? [];
}

export async function coreReply(
  message: string,
  search: (term: string) => Promise<{ slug: string; name: string; division: string; regulated: boolean }[]>,
  pricing?: { services: PricedService[]; data: EngineData; international: InternationalPackage[] },
): Promise<CoreReply> {
  const disclaimer = "Demo mode: this reply comes from NexCore's service catalogue, not from an AI model.";
  const text = message.trim().slice(0, 2000);
  if (BLOCKED.test(text)) {
    return { mode: "demo", agent: "CORE Support", services: [], escalate: true, disclaimer,
      text: "Please don't share OTPs, passwords, PINs or card numbers here. NexCore will never ask for them." };
  }
  const agent = routeAgent(text);
  const priced = pricing ? pricingAnswer(text, pricing) : null;
  if (priced) {
    return { mode: "demo", agent: "CORE Sales", text: priced.text, services: [], escalate: priced.escalate, pricing: priced,
      disclaimer: "Demo mode: figures come from NexCore's approved fee data and calculator, not from an AI model." };
  }
  const seen = new Map<string, { slug: string; name: string; division: string; regulated: boolean; score: number }>();
  for (const w of keywords(text)) {
    for (const s of await search(w)) {
      const cur = seen.get(s.slug);
      seen.set(s.slug, { ...s, score: (cur?.score ?? 0) + 1 });
    }
  }
  const services = [...seen.values()].sort((a, b) => b.score - a.score).slice(0, 5).map((s) => ({ slug: s.slug, name: s.name, division: s.division, regulated: s.regulated }));
  const parts: string[] = [];
  if (services.length) parts.push("These NexCore services match what you asked about.");
  if (agent === "CORE Sales") parts.push("Prices depend on your business, so we send an itemised quote after a short call.");
  if (services.some((s) => s.regulated)) parts.push("Some of this work must be signed by an authorised professional; NexCore coordinates it.");
  if (!services.length) parts.push("I couldn't match that to a service. A NexCore expert can help: book a consultation and we'll reply within one working day.");
  return { mode: "demo", agent, text: parts.join(" "), services, escalate: !services.length, disclaimer };
}
