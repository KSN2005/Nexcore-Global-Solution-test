import fs from "node:fs";
import path from "node:path";

/**
 * Loads `.env.local` for standalone DB CLI scripts without overriding any variable
 * already provided in `process.env` (including empty string test overrides).
 */
export function loadLocalEnvForCli() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const clean = raw.replace(/#.*$/, "").trim();
    if (!clean || !clean.includes("=")) continue;
    const eq = clean.indexOf("=");
    const key = clean.slice(0, eq).trim();
    let val = clean.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!/^[A-Z0-9_]+$/i.test(key)) continue;
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}
