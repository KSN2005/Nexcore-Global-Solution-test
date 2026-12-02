# NexCore Global Solution 2.0

Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 + MongoDB/Mongoose. One codebase for the website, and later the client portal (`/portal`), admin (`/admin`), billing (`/billing`) and CORE.

**Status: Phase 1 complete.** See [docs/PHASE-1-REPORT.md](docs/PHASE-1-REPORT.md).

## Run it

Needs Node 20.9+ and a MongoDB database (Atlas, or local MongoDB 6+).

```bash
npm install
cp .env.example .env.local      # set MONGODB_URI
npm run seed                    # loads the 6 divisions and 80 services into MongoDB
npm run dev                     # http://localhost:3000  (add ?nointro to skip the intro)
```

Without `MONGODB_URI`, development mode still runs: services are read from `src/config/catalogue.ts`, a yellow banner says so, and the contact form honestly reports that enquiries can't be saved. Staging and production refuse to start without `MONGODB_URI` and a 32-character `AUTH_SECRET`.

## Checks

```bash
npm run typecheck     # TypeScript
npm run lint          # ESLint (next/core-web-vitals + typescript)
npm test              # Vitest unit tests
npm run build         # production build
npm start &           # then:
CHROME_PATH=/usr/bin/google-chrome npm run test:e2e   # Playwright (or run `npx playwright install chromium` and omit CHROME_PATH)
```

## Where things are

```
src/app/(marketing)/        public pages: home, services, industries, solutions, products, about, contact, core
src/app/(auth)/login        client login placeholder until Phase 3
src/app/api/v1/             leads, services, services/[slug], core/chat, health   (Node.js runtime)
src/components/ui/          shadcn-style primitives (button, input, label, card, accordion, dialog)
src/components/home/        homepage sections; each takes its copy as props, ready for the CMS
src/components/layout/      header + mega menu, footer, search, country selector, IntroAnimation
src/components/core/        CORE orb, chat, floating widget
src/config/                 env validation, company facts, catalogue seed, editorial content
src/lib/                    mongodb connection, validators (Zod), rate limit, API helpers
src/models/                 Mongoose: Lead, Service, ServiceCategory, AuditLog
src/server/                 services (business logic) and repositories (database access)
public/assets/logo/         official logo files (from NEXCORE-LOGO-ALL-VERSIONS-FOR-CANVA.pdf)
public/assets/intro/        intro video (720p, mobile 360p, poster)
tests/unit, tests/e2e       Vitest and Playwright
```

Brand tokens live in `src/app/globals.css` (`--brand-primary` #596B3E, `--brand-secondary` #A5AC88, `--brand-background` #F5F0E6, `--brand-charcoal` #302A24). Components use the Tailwind names `primary`, `sage`, `ivory`, `charcoal`.

## Live preview in Claude

`npm run preview:build` (with the site running on :3000) packs every server-rendered page into `preview-dist/`, which is published as the artifact "NexCore Global Solution 2.0 — Live preview" (slug `1fab9a7b-d928-476c-aabb-5f5d1818db19`).

In the preview, **Edit text** lets you click and change any text, and **Request a change** takes free-text requests. Both are saved to the artifact's database (`edits` and `requests`, readable only by the owner and editors). Claude reads them, makes the change in this source code, rebuilds, republishes, and marks each item applied.
