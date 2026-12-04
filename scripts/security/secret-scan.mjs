#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ZERO_SHA = "0000000000000000000000000000000000000000";
const FORBIDDEN_FILE = /(?:^|\/)(?:\.env(?!\.example$)(?:\..*)?|id_rsa(?:\..*)?|id_ed25519(?:\..*)?|\.npmrc|\.netrc)$|\.(?:pem|key|p12|pfx|jks|crt|cer)$/i;
const SECRET_ENV_KEYS = /^(?:MONGODB_URI|AUTH_SECRET|OPENAI_API_KEY|ANTHROPIC_API_KEY|AZURE_SPEECH_KEY|RAZORPAY_KEY_ID|RAZORPAY_KEY_SECRET|RAZORPAY_WEBHOOK_SECRET|SMTP_USER|SMTP_PASSWORD|S3_ACCESS_KEY_ID|S3_SECRET_ACCESS_KEY|TURNSTILE_SECRET_KEY|STAGING_ACCESS_PASSWORD)$/;

function git(args, opts = {}) {
  return execFileSync("git", args, { encoding: "utf8", ...opts }).trim();
}

function findGitleaks() {
  const candidates = [
    process.env.GITLEAKS_PATH,
    "gitleaks",
    "gitleaks.exe",
    path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Links", "gitleaks.exe"),
    path.join(process.env.USERPROFILE || "", "scoop", "shims", "gitleaks.exe"),
    "C:\\ProgramData\\chocolatey\\bin\\gitleaks.exe",
  ].filter(Boolean);

  for (const bin of candidates) {
    const res = spawnSync(bin, ["version"], { encoding: "utf8" });
    if (res.status === 0) return bin;
  }
  return null;
}

function checkEnvExample() {
  if (!fs.existsSync(".env.example")) return;
  const lines = fs.readFileSync(".env.example", "utf8").split(/\r?\n/);
  for (const [idx, raw] of lines.entries()) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line || !line.includes("=")) continue;
    const eq = line.indexOf("=");
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (SECRET_ENV_KEYS.test(key) && val !== "") {
      console.error(`BLOCKED: .env.example line ${idx + 1} has a non-empty value for secret key ${key}. Keep placeholders blank.`);
      process.exit(1);
    }
  }
}

function checkStaged() {
  const gl = findGitleaks();
  if (!gl) {
    console.error("BLOCKED: Gitleaks is not installed or unavailable on PATH / GITLEAKS_PATH. Refusing commit without secret scan.");
    process.exit(1);
  }
  const staged = git(["diff", "--cached", "--name-only", "--diff-filter=ACMR"])
    .split(/\r?\n/)
    .filter(Boolean);
  if (staged.length === 0) {
    console.log("pre-commit: 0 staged files to scan (Gitleaks available).");
    return;
  }
  const bad = staged.filter((f) => FORBIDDEN_FILE.test(f));
  if (bad.length > 0) {
    console.error("BLOCKED: Forbidden private env/key file staged:\n  " + bad.join("\n  "));
    process.exit(1);
  }
  if (staged.includes(".env.example")) checkEnvExample();
  const res = spawnSync(gl, ["git", "--staged", "--redact", "--no-banner"], { stdio: "inherit" });
  if (res.status !== 0) {
    console.error("BLOCKED: Gitleaks detected a potential secret in staged changes (values redacted).");
    process.exit(res.status || 1);
  }
  console.log(`pre-commit: verified ${staged.length} staged file(s) clean with Gitleaks.`);
}

function checkPush() {
  if (git(["rev-parse", "--is-shallow-repository"]) === "true") {
    console.error("BLOCKED: Shallow Git clone detected. Fetch full history (`git fetch --unshallow`) before pushing.");
    process.exit(1);
  }
  checkEnvExample();

  const gl = findGitleaks();
  if (!gl) {
    console.error("BLOCKED: Gitleaks is not installed or unavailable on PATH / GITLEAKS_PATH. Refusing push without secret scan.");
    process.exit(1);
  }

  let stdin = "";
  // Git pre-push passes <remote_name> <remote_url>; manual invocations without args scan HEAD instead of blocking on stdin.
  if (process.argv.length > 3) {
    try { stdin = fs.readFileSync(0, "utf8"); } catch {}
  }
  const updates = stdin
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split(/\s+/))
    .filter((parts) => parts.length >= 4 && parts[1] !== ZERO_SHA);

  const ranges = [];
  if (updates.length > 0) {
    for (const [, localSha, , remoteSha] of updates) {
      if (remoteSha === ZERO_SHA) {
        const remoteRefs = git(["for-each-ref", "--format=%(refname)", "refs/remotes/"]).split(/\r?\n/).filter(Boolean);
        ranges.push(remoteRefs.length ? `${localSha} --not --remotes` : localSha);
      } else {
        ranges.push(`${remoteSha}..${localSha}`);
      }
    }
  } else {
    ranges.push("HEAD");
  }

  for (const range of ranges) {
    const revArgs = range.includes("--not") ? ["rev-list", ...range.split(" ")] : ["rev-list", range];
    const commits = git(revArgs).split(/\r?\n/).filter(Boolean);
    if (commits.length === 0) continue;

    // Check commit trees for forbidden env/key files (including files added then deleted in history).
    for (const sha of commits) {
      const files = git(["diff-tree", "--no-commit-id", "--name-only", "-r", "--root", sha]).split(/\r?\n/).filter(Boolean);
      const bad = files.filter((f) => FORBIDDEN_FILE.test(f));
      if (bad.length > 0) {
        console.error(`BLOCKED: Forbidden file in commit ${sha.slice(0, 8)}:\n  ` + bad.join("\n  "));
        process.exit(1);
      }
    }

    const logOpts = range.includes("--not") ? range : range.includes("..") ? range : `${range}`;
    const scan = spawnSync(gl, ["git", `--log-opts=${logOpts}`, "--redact", "--no-banner"], { stdio: "inherit" });
    if (scan.status !== 0) {
      console.error(`BLOCKED: Gitleaks detected a potential secret in outgoing commits (${logOpts}).`);
      process.exit(scan.status || 1);
    }
    console.log(`pre-push: scanned ${commits.length} outgoing commit(s) (${logOpts}) clean with Gitleaks.`);
  }

  if (process.env.NEXCORE_SKIP_BUILD_CHECKS !== "1" && fs.existsSync("package.json")) {
    const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
    for (const script of ["typecheck", "lint", "test"]) {
      const r = spawnSync(npmCmd, ["run", script], { stdio: "inherit", shell: process.platform === "win32" });
      if (r.status !== 0) {
        console.error(`BLOCKED: \`npm run ${script}\` failed.`);
        process.exit(r.status || 1);
      }
    }
  }
}

const cmd = process.argv[2];
if (cmd === "staged") checkStaged();
else if (cmd === "push") checkPush();
else {
  console.error("Usage: node scripts/security/secret-scan.mjs <staged|push>");
  process.exit(2);
}
