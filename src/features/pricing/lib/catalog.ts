/** The seed pricing data bundled for the browser calculator. The server reads the approved database instead. */
import { FEE_MAP } from "@/config/pricing/fees";
import { PROFESSIONAL_RULES, TAX } from "@/config/pricing/settings";
import type { EngineData } from "./engine";

export const SEED_ENGINE_DATA: EngineData = {
  fees: FEE_MAP,
  professional: Object.fromEntries(PROFESSIONAL_RULES.map((r) => [r.key, r])),
  tax: TAX,
};
