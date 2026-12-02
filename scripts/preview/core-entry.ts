/** Preview bundle: CORE's pipeline (same code as the site), approved pricing data, voice. */
import { runCore, repeatLast, draftEmail, type CoreAnswer, type CoreState } from "../../src/features/core/lib/pipeline";
import { VoiceController } from "../../src/features/core/lib/voice";
import { VoiceSession } from "../../src/features/core/lib/voice-session";
import { speechify, sentences, pickVoice, phrases } from "../../src/features/core/lib/speech";
import { parseCommand } from "../../src/features/core/lib/commands";
import type { Lang } from "../../src/features/core/lib/nlu";
import { PRICED_SERVICES } from "../../src/config/pricing/services";
import { INTERNATIONAL_PACKAGES } from "../../src/config/pricing/international";
import { SEED_ENGINE_DATA } from "../../src/features/pricing/lib/catalog";
let state: CoreState = {};
const pricing = { services: PRICED_SERVICES, data: SEED_ENGINE_DATA, international: INTERNATIONAL_PACKAGES };
export const voice = new VoiceController();
export { VoiceSession, speechify, sentences, parseCommand, pickVoice, phrases };
export function ask(message: string, opts: { inputMode?: "text" | "voice"; asrConfidence?: number; lang?: Lang } = {}): CoreAnswer {
  const a = runCore({ message, state, ...opts }, { pricing });
  state = a.state;
  return a;
}
export function repeat(lang: Lang): CoreAnswer | null { const a = repeatLast(state, lang, { pricing }); if (a) state = a.state; return a; }
export function email(lang: Lang) { return draftEmail(state, lang); }
