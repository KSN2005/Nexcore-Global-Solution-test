# Phase 1 report (18 November 2026)

## Built
- Next.js 16 + TypeScript + Tailwind 4 project in the structure from the brief, with Zod-validated environment (dev/staging/production).
- Design tokens from the official logo PDF; Manrope headings, Inter body, tabular numbers; darker olive for small text to meet contrast.
- Official logo in seven website variants (header on white, footer on charcoal, stacked, symbol), cover strips matched to each background; favicons.
- `IntroAnimation`: the supplied intro video, once per browser (localStorage), Skip button, Escape to skip, skipped for reduced motion / Save-Data / 2G / blocked autoplay, 15-second failsafe, mobile 360p file, never blocks rendering.
- Header with Services mega menu, search (Ctrl K), country selector, Book consultation, Client login, Ask CORE; mobile drawer.
- Homepage with all 16 content sections plus footer (17 in total), each a reusable component.
- Service catalogue: 6 divisions, 80 services, a page for each, with documents, process, FAQ (where written), related services, quote CTA, enquiry form and Ask CORE. Structured data: Organization, Service, BreadcrumbList, FAQPage.
- Industries, country solutions (India and US available; UAE, UK, Canada, Australia marked "not confirmed"), products, about, contact, CORE pages.
- Contact form: React Hook Form + Zod (same schema on server), consent record, honeypot, rate limit, real reference number.
- MongoDB: cached connection, Lead / Service / ServiceCategory / AuditLog models with indexes and validation, idempotent seed script.
- APIs: `POST /api/v1/leads`, `GET /api/v1/services`, `GET /api/v1/services/[slug]`, `POST /api/v1/core/chat`, `GET /api/v1/health`.
- CORE floating assistant and full page in charcoal/olive/sage, demo mode clearly labelled, refuses OTPs/passwords.
- SEO: metadata, canonical URLs, sitemap, robots, 10 permanent redirects from the old site's URLs.
- Security headers including a Content Security Policy.

## Checks run (18 Nov 2026)
| Check | Result |
|---|---|
| `tsc --noEmit` | passed, 0 errors |
| `eslint .` | passed, 0 problems |
| `vitest run` | 26 of 26 passed |
| `next build` | passed, 114 pages |
| Playwright (Chrome) | 17 of 17 passed: no overflow at 320, 375, 390, 768, 1024, 1440, 1920 px; logo; mega menu; mobile menu; service page; contact form; CORE; redirects; API; intro once / skip / reduced motion |

## Not verified against a real database
MongoDB couldn't run in the build environment (MongoDB's download server is blocked, and running a downloaded database binary was not permitted). So the following are written but untested against a live database: `connectDB`, the Mongoose models, `npm run seed`, saving a lead, and reading services from MongoDB. The lead logic itself is unit-tested with an in-memory repository. Run `npm run seed` and submit the contact form once with `MONGODB_URI` set to confirm.

## Not built yet (by plan)
- Phase 2: calculators, package builder and pricing (pages say so).
- Phase 3+: Auth.js accounts, client portal, admin, billing, payments, live CORE with OpenAI.
- Lead email notifications (SMTP settings are in `.env.example`; sending isn't wired yet).
- Knowledge-centre articles.
- shadcn components were written in shadcn's style by hand because its registry isn't reachable from the build environment; `components.json` is in place so `npx shadcn add` works on your machine.
- Legal pages (privacy, terms, refund) still link to the current live site and must be migrated before this replaces it.
