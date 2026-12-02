# NexCore transparent pricing — design

Part of NexCore Global Solution 2.0 (Next.js App Router, TypeScript, MongoDB/Mongoose,
Tailwind). This document covers the pricing platform: what is built in this phase,
and what follows in the admin and client-portal phases.

**The rule everything else serves:** a government fee is shown only when it comes
from an official fee schedule. Unknown fees are never replaced with a guess, never
shown as ₹0, and competitor prices are never used as government fees.

---

## 1. Application architecture

```
Browser (public site)                       Admin dashboard (next phase)
  /transparent-pricing  ─┐                    pricing editor, approvals,
  calculator (client)    │  same pure engine  revision history, CSV export
  /…-bookkeeping pages   │                          │
          │              ▼                          ▼
          │      src/lib/pricing/engine.ts  ◄── POST /api/v1/admin/pricing/{update,approve}
          │      (pure, no I/O, integer paise)      │ requireAdmin + 4-eyes approval
          ▼              ▲                          ▼
  GET/POST /api/v1/pricing/calculate   src/server/pricing/admin-service.ts
  POST /api/v1/quotes  ───────────────►  recalculates server-side, never trusts
  GET  /api/v1/government-fees           a client total; stores Quotation with
  GET  /api/v1/international-packages    status + warnings; AuditLog on every change
          │                                         │
          ▼                                         ▼
  pricing-repository (MongoDB when MONGODB_URI is set; reviewed seed file otherwise)
          ▲
  scripts/pricing/verify-sources.ts  (scheduled) — re-checks official source pages,
  flags stale or possibly-changed fees as PricingVerification records for a human.
  It never publishes a fee.

CORE assistant ── reads the same catalogue + engine; asks for missing variables;
                  cites source + last-verified date; escalates unknowns to a person.
```

The engine is a pure module so the browser can show totals instantly, while every
payable amount (quote, order, invoice) is recomputed on the server from the
approved database.

## 2. Folder structure (pricing-related)

```
docs/PRICING.md                         this design
src/lib/pricing/
  types.ts                              shared types (rules, components, services, results)
  engine.ts                             calculation engine (pure)
  format.ts                             ₹ / $ formatting, status labels
src/config/pricing/
  sources.ts                            government portals + official evidence URLs
  fees.ts                               government fee components with verification status
  services.ts                           Indian service catalogue (categories A–H)
  international.ts                      international bookkeeping packages
  settings.ts                           professional-fee rules, tax settings
src/models/pricing/                     Mongoose models (see §3)
src/server/pricing/
  pricing-repository.ts                 DB or seed fallback
  quote-service.ts                      server-side quotation builder
  admin-service.ts                      propose / approve / archive with audit trail
  verification.ts                       source re-check logic (injectable fetch)
src/app/api/v1/pricing/calculate        GET (no personal data) and POST
src/app/api/v1/quotes                   POST
src/app/api/v1/government-fees          GET
src/app/api/v1/international-packages   GET
src/app/api/v1/admin/pricing/{update,approve}  POST (admin only)
src/app/(marketing)/transparent-pricing  public pricing page + calculator
src/app/(marketing)/{international,us,canada,uae}-bookkeeping, dubai-vat-accounting
src/components/pricing/                 PricingCard, Breakdown, Calculator, Directory,
                                        InternationalPage, VerificationBadge
scripts/pricing/verify-sources.ts       scheduled verification job
tests/unit/pricing-*.test.ts            engine, quote, admin, verification tests
```

## 3. Pricing database schema (Mongoose)

| Model | Purpose | Key fields |
|---|---|---|
| GovernmentPortal | Authority + portal | `key`, `authority`, `ministry`, `url` |
| GovernmentFeeSchedule | One government fee component | `key`, `label`, `authority`, `portalKey`, `rule` (see §6), `basis` (fixed / zero / per-unit / slab / matrix / state table / late fee / unknown), `status` (verified / pending / needs_review / unknown), `evidenceUrl`, `reference` (rule or notification), `effectiveFrom`, `lastVerified`, `reviewIntervalDays`, `version`, `archivedAt` |
| FeeCalculationRule | Rule body, versioned with the schedule | embedded in GovernmentFeeSchedule.rule |
| ProfessionalFeeRule | NexCore's fee | `key`, `amountPaise`, `scope[]`, `appliesTo` (category or service), `model` (standard / custom_quote / package) |
| PricingVerification | A check of one fee against its source | `feeKey`, `checkedAt`, `result` (unchanged / changed / unreachable / stale), `contentHash`, `proposedRule`, `reviewStatus`, `reviewedBy` |
| InternationalPackage | Non-Indian pricing | `key`, `region`, `name`, `startingAmount`, `currency`, `billingUnit` (null until approved), `includedTransactions`, `scope[]`, `excludes[]`, `offersLocalCurrencyQuote` |
| PricingRevision | Every proposed change | `entity`, `entityKey`, `before`, `after`, `reason`, `evidenceUrl`, `proposedBy`, `approvedBy`, `status` (pending / approved / rejected), timestamps |
| Quotation | Server-calculated quote | `reference`, `serviceSlug`, `inputs`, `lines[]` (government / professional / third-party / tax), `totals`, `status` (issued / needs_review), `warnings[]`, `consent`, `contact` |
| AuditLog | (existing) | every pricing change and quote |
| Customer, Order, Invoice, Payment, Document | Client portal phase | separate statutory fees, professional fees, disbursements and taxes on every invoice |

Indexes: unique `key` on schedules, rules, packages; `{status, lastVerified}` for the
verification job; `{entityKey, createdAt}` on revisions; unique `reference` on quotes.

## 4. Service catalogue model

```ts
PricedService {
  slug, name, category: A–H, authority, portalKey,
  billing: "one-time" | "recurring",
  applicants: ("individual" | "business" | "ngo")[],
  stateSpecific: boolean,
  pricing: "standard" | "custom_quote" | "package" | "third_party",
  fees: GovernmentFeeSchedule keys,          // government components
  thirdParty: ThirdPartyCharge[],            // DSC, stamp paper, certification body…
  fields: CalculatorField[],                 // which variables this service needs
  scope, excludes, documents, timeline
}
```

Admins add services, portals and rules as data; no code change is needed. The seed
file is the starting catalogue, loaded into MongoDB by `npm run seed`.

## 5. Government fee verification design

Each fee component carries a status:

| Status | Meaning | Shown to customers as |
|---|---|---|
| `verified` | Read on the official source on `lastVerified`, within `reviewIntervalDays` | the amount + "Verified on <date>" + source link |
| `pending` | Amount taken from secondary material, not yet confirmed on the official source | the amount + "Pending official verification"; total is "Estimated" |
| `needs_review` | A rule change was reported, or the verification job flagged it | the amount + "Under review"; total is "Estimated" |
| `unknown` | No reliable amount | "Government fee subject to official verification"; no amount and no ₹0 |

A verified fee whose `lastVerified` is older than its review interval is treated as
`needs_review` automatically.

The **verification job** (`scripts/pricing/verify-sources.ts`, run daily by a cron
or a scheduler) loads each fee's evidence URL and compares a hash of the page with
the stored hash. It also flags stale fees. It writes PricingVerification records
only; an administrator reads the official source, enters the new amount as a
PricingRevision, and a **different** administrator approves it. An AI extraction
can never publish a fee.

Not every portal has an API and none of these fee schedules is consumed as a live
API; schedules come from the official pages and notifications listed in
`src/config/pricing/sources.ts`.

## 6. Pricing calculator logic

All amounts are integer paise.

```
government  = Σ component(rule, inputs)     → amount | unknown, with status
professional = rule.amount (₹2,000 default; one fee per defined service, never
               multiplied by documents inside the package) | custom quote
thirdParty  = Σ declared charges (amount or "quoted separately")
tax         = professional × GST rate (default 18%, admin setting)
              + tax on government/third-party lines only if the admin setting says so
total       = government + professional + thirdParty + tax
status      = verified   if every government component is verified and fresh
              estimated  if any is pending / needs review, or a required input is missing
              incomplete if any government component is unknown (total excludes it)
              custom_quote if the professional fee is a custom quote
```

Rule types: `zero`, `fixed`, `perUnit` (e.g. trademark classes × applicant rate ×
filing mode), `slab` (e.g. authorised capital), `matrix` (e.g. FSSAI licence × years),
`stateTable` (stamp duty, per state), `lateFee` (per-day additional fees, labelled as
additional fees and never as filing fees), `choice` (on time / late / change).
Penalties, interest and tax liabilities are not filing fees and are never added.

International packages never add the Indian ₹2,000 fee and show their own currency.

## 7. UI component structure

```
/transparent-pricing
  PageHero (headline + subheadline + "independent provider" disclaimer)
  HowPricingWorks   (5-line formula, status legend)
  Directory         (search + filters: category, department, state, one-time/recurring,
                     fixed/variable fee, applicant type)
    PricingCard ×n  (name, government fee, professional fee, additional charges,
                     GST, estimated total, last verified, official source, documents,
                     timeline, inclusions/exclusions, Apply / Calculate / Ask CORE)
  Calculator        (service picker → dynamic fields → Breakdown with assumptions,
                     warnings and status; recalculates on every change)
  InternationalStrip → /international-bookkeeping
/international-bookkeeping, /us-…, /canada-…, /uae-…, /dubai-vat-accounting
  InternationalPage (package cards, scope, exclusions, currency notes)
```

## Phase plan

- **This phase:** design, engine, seed catalogue with verification status, public
  pricing page, calculator, international pages, public APIs, quote API, admin
  service + guarded admin routes, verification job, CORE pricing answers, tests.
- **Admin phase:** sign-in and roles, pricing dashboard UI over the admin service,
  CSV/Excel export, promotional discounts, quotation overrides with approvals.
- **Client portal phase:** accounts, orders, document upload, challan uploads,
  invoices (statutory fees, professional fees, disbursements and taxes as separate
  sections), payment gateway, receipts, messaging, renewal reminders.

Tax treatment of reimbursed government fees (pure-agent rules) is a setting that a
qualified tax professional must review; it is not assumed to be GST-exempt.
