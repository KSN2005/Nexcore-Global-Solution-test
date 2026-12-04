# Security Operations & Release Guide

## 1. Local Pre-Commit & Pre-Push Checks (Windows PowerShell)

Install the versioned Git hooks once per clone:

```powershell
npm run hooks:install
```

If `gitleaks` is not already on your Windows `PATH`, install the official release (`winget install Gitleaks.Gitleaks` or `scoop install gitleaks`) or point `GITLEAKS_PATH` to `gitleaks.exe`:

```powershell
$env:GITLEAKS_PATH = "C:\path\to\gitleaks.exe"
npm run security:scan
```

Verify hooks locally:
- `git config --get core.hooksPath` should return `.githooks`.
- `.githooks/pre-commit` blocks forbidden `.env*` (except `.env.example`), key files (`*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.jks`), non-empty secret placeholders in `.env.example`, and fails closed if `gitleaks` is missing or reports a leak in staged files.
- `.githooks/pre-push` blocks shallow clones, checks all outgoing commits (including new branches and files later deleted in commits) with Gitleaks, and runs `typecheck`, `lint`, and `npm test`.

> **Important limitation:** Local Git hooks can always be bypassed (`git commit --no-verify` / `git push --no-verify`), and GitHub Actions CI only runs **after** code has already been uploaded to GitHub. Never rely on CI alone to prevent secret exposure.

---

## 2. GitHub Repository Controls (Owner Verification Required)

Confirm the following settings in the GitHub repository settings UI (`UNVERIFIED` until manually confirmed in the GitHub web console):
1. Repository visibility stays **Private**.
2. **Push Protection** and **Secret Scanning** are enabled under *Settings → Code security & analysis*.
3. Branch ruleset / protection on `main`:
   - Require a pull request before merging (with at least 1 reviewer approval).
   - Require passing CI checks (`Secret Scan`, `Dependency Review`, `Typecheck, Lint, Tests, Build & Prod Audit`).
   - Block force pushes and branch deletions.

---

## 3. Environment Separation & Secret Management

Keep staging and production credentials completely separate. Never commit `.env` or `.env.local`; store values only in the hosting provider's encrypted secret manager:

- **Staging (`APP_ENV=staging`):** Dedicated staging `MONGODB_URI` / `MONGODB_DB`, staging `AUTH_SECRET` (32+ chars), `STAGING_ACCESS_PASSWORD` (required to block anonymous visitors), **both** Turnstile test keys (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`, required outside development), optional sandbox `SMTP_*` / test `LEAD_NOTIFY_TO`, keep `CORE_MODEL_PROVIDER` and `CORE_TTS_PROVIDER` empty to keep paid calls off, and keep `ENABLE_PUBLIC_QUOTES=false`.
- **Production (`APP_ENV=production`):** Separate production `MONGODB_URI` / `MONGODB_DB`, separate `AUTH_SECRET`, `APP_URL=https://www.nexcoreglobalsolution.com`, production `SMTP_*`, `LEAD_NOTIFY_TO=info@nexcoreglobalsolution.com`, Turnstile keys (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`), optional `CORE_MODEL_PROVIDER` / `ANTHROPIC_API_KEY` / `AZURE_SPEECH_KEY`.

---

## 4. Incident Response: Suspected Secret Exposure

If any secret is ever suspected of reaching Git or client output:
1. **Block push immediately**; do not suppress findings or rewrite public history first.
2. **Revoke and rotate** the exposed credential in its provider console (MongoDB Atlas database user, Anthropic, Azure Speech, SMTP, Cloudflare Turnstile, or hosting tokens).
3. **Audit provider usage logs** for unauthorized access or unexpected token/DB activity during the exposure window.
4. Confirm the replacement key is configured strictly in the hosting secret manager (`server-only`) and re-run `gitleaks git --redact` on clean history.

---

## 5. Production Launch Owner Checklist

- **MFA & Accounts:** Hardware/TOTP MFA enabled on GitHub, domain registrar, DNS provider, hosting platform, MongoDB Atlas, email/SMTP, Cloudflare, and AI/TTS consoles.
- **Domain Protection & Email Authentication:** Enable registrar lock & DNSSEC; configure **SPF**, **DKIM**, and **DMARC** on `nexcoreglobalsolution.com` matching your SMTP provider so enquiry notifications deliver reliably.
- **Database Least Privilege & Backups:** App DB user limited to read/write on the application database (no cluster-admin role); enable automated MongoDB backups and test restoration into an isolated database before launch.
- **Monitoring & Alerts:** Alert on `lead.create failed`, `lead.notify` (`status !== "sent"`), `HTTP 503` spikes, and `HTTP 429` bursts.
- **Verification & Rollback:** Smoke-test the preview URL before DNS switch (`/api/v1/health`, `/contact`, `/privacy`, `/terms`, `/calculators`, `/services`), and keep instant deployment rollback ready in your hosting platform.
