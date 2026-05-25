# Implementation Plan: Custom Stripe Checkout Page (V1 POC)

**Branch**: `001-stripe-checkout-poc` | **Date**: 2026-05-25 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-stripe-checkout-poc/spec.md`

## Summary

Build a small Next.js app that hosts a single custom-designed checkout page emulating the reference image. The page reads Derick's Stripe Products + Prices live (no hardcoded catalog), presents the five RTR bundle tiers as radio cards plus three optional add-ons as a radio group with a "No add-on" default, and collects payment via the Stripe Payment Element (card + Apple Pay + Google Pay). Payment is processed via the **Stripe Checkout Sessions API in `ui_mode: 'elements'`** — Stripe's current recommended pattern for custom checkouts. V1 has no application database and no webhook handler: the Stripe Dashboard is the authoritative order record. Deployed to Vercel on `checkout.ryanlevesque.net`. Phase 0 research, data model, contracts, and quickstart are written alongside this plan.

## Technical Context

**Language/Version**: TypeScript 5.x on Node 20 (Vercel default).
**Primary Dependencies**:
- `next@15` (App Router) for routing, server components, route handlers, and Vercel-native deployment.
- `react@19` (paired with Next 15).
- `stripe@latest` (server-side Node SDK) for Products/Prices fetch and Checkout Session creation.
- `@stripe/stripe-js@latest` + `@stripe/react-stripe-js@latest` for client-side Payment Element rendering.
- `zod@latest` for server-side payload validation on the create-session endpoint.
- `tailwindcss@4` for styling, driven by CSS variables sourced from `branding/brand-tokens.md`.

**Storage**: None for V1. Order persistence is a V2 concern (alongside Keap). Stripe Dashboard is V1 source of truth.

**Testing**:
- `vitest` for unit tests on pure helpers (catalog normalization, total calculation, URL tier param parsing).
- Manual end-to-end validation in Stripe test mode (cards + wallets) verified against the Stripe Dashboard — sufficient for V1 success bar.
- Playwright is deliberately *out* of scope for V1; revisit if regression surface grows.

**Target Platform**: Modern desktop + mobile browsers (Safari, Chrome, Firefox, Edge). HTTPS required for Apple Pay.

**Project Type**: Single Next.js web app (not a monorepo).

**Performance Goals**: Time to interactive < 2s on a desktop broadband connection. Tier/add-on selection updates total within 200 ms (SC-003).

**Constraints**:
- Must run on Vercel's free Hobby plan for the POC.
- Must read all product data from Stripe — zero hardcoded prices/SKUs/IDs (FR-009).
- Charged amount must be derived server-side from selected Price IDs, never from client-supplied amounts (FR-017).
- HTTPS for the deployed domain (Apple Pay requirement).

**Scale/Scope**: Single page, single funnel. POC volume expected to be dozens of test charges, not production traffic. V2 will harden for launch volume.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

The project constitution at `.specify/memory/constitution.md` is still the unfilled Spec Kit template — no principles have been ratified. There are therefore **no defined gates to evaluate**. This Constitution Check is treated as a pass-through.

When/if the team ratifies a constitution (e.g., "test-first", "no premature abstraction", "deploy-on-merge"), re-run this gate against this plan and update the Complexity Tracking section if any violations need justification.

**Result**: PASS (vacuous — no gates defined).

## Project Structure

### Documentation (this feature)

```text
specs/001-stripe-checkout-poc/
├── spec.md                    # Feature specification (already written)
├── plan.md                    # This file
├── research.md                # Phase 0 — key technical decisions
├── data-model.md              # Phase 1 — entities + normalized shapes
├── quickstart.md              # Phase 1 — local dev + deploy walkthrough
├── contracts/
│   ├── catalog.md             # GET /api/catalog contract
│   └── create-session.md      # POST /api/checkout-session contract
└── checklists/
    └── requirements.md        # Spec quality checklist (from /speckit-specify)
```

### Source Code (repository root)

A single Next.js 15 App Router project at the repo root. No monorepo, no separate frontend/backend split — Next.js gives us both server route handlers and client components in one tree.

```text
app/
├── layout.tsx                          # Root layout, fonts (Inter, P22 Mackinac Pro)
├── page.tsx                            # Marketing landing or redirect to /checkout
├── checkout/
│   ├── page.tsx                        # Server component — fetches catalog, renders CheckoutForm
│   └── components/
│       ├── CheckoutForm.tsx            # Client component — Elements wrapper + form orchestration
│       ├── ContactSection.tsx          # Full Name / Email / Phone fields
│       ├── ShippingSection.tsx         # Street / City / State (US dropdown) / ZIP / Country
│       ├── TierSelector.tsx            # 5 radio cards driven by catalog.tiers
│       ├── Divider.tsx                 # Visual divider between tier + add-on sections
│       ├── AddonSelector.tsx           # Radio group: "No add-on" + each catalog.addons entry
│       ├── OrderSummary.tsx            # Subtotal / Tax ($0.00) / Total + Pay button
│       └── PaymentSection.tsx          # Stripe Payment Element host
├── return/
│   └── page.tsx                        # Confirmation — reads ?session_id, fetches and displays
├── api/
│   ├── catalog/
│   │   └── route.ts                    # GET — returns normalized catalog (tiers + addons)
│   └── checkout-session/
│       └── route.ts                    # POST — creates Stripe Session, returns clientSecret
└── globals.css                         # Tailwind + brand-token CSS variables

lib/
├── stripe/
│   ├── server.ts                       # Singleton: new Stripe(env.STRIPE_SECRET_KEY)
│   ├── catalog.ts                      # fetchCatalog(): list active Products + default Prices, normalize
│   └── payment-intent.ts               # createPaymentIntent({tierPriceId, addonPriceId?, contact, shipping}) — internally a Stripe PaymentIntent, see research.md R-01
├── selection.ts                        # pure helpers: parseTierFromUrl, computeTotal, validateSelection
└── env.ts                              # zod-validated env access

public/
└── .well-known/
    └── apple-developer-merchantid-domain-association   # Apple Pay domain verification file

tests/
└── unit/
    ├── selection.test.ts               # parseTierFromUrl, computeTotal, validateSelection
    └── catalog.test.ts                 # catalog normalization against Stripe fixture

branding/                               # Existing — read by globals.css for tokens
└── brand-tokens.md

specs/                                  # Existing — Spec Kit artifacts
.specify/                               # Existing — Spec Kit harness
```

**Structure Decision**: Single Next.js App Router project at the repo root. Server components fetch the Stripe catalog at request time; client components hold form state and the Payment Element. Route handlers under `app/api/*` handle catalog refresh (if needed beyond initial server render) and Session creation. No separate backend service. This matches the V1 "small POC" footprint and the Vercel-native deploy story without paying for a monorepo we don't need yet.

## Phase Outputs

| Phase | Artifact | Status |
|---|---|---|
| 0 — Outline & Research | [research.md](./research.md) | Written |
| 1 — Design & Contracts | [data-model.md](./data-model.md) | Written |
| 1 — Design & Contracts | [contracts/catalog.md](./contracts/catalog.md) | Written |
| 1 — Design & Contracts | [contracts/create-session.md](./contracts/create-session.md) | Written |
| 1 — Design & Contracts | [quickstart.md](./quickstart.md) | Written |
| 2 — Task Breakdown | tasks.md | **Not generated here** — run `/speckit-tasks` next |

## Complexity Tracking

No constitution-level violations to justify. Notable scope choices already documented in spec.md Assumptions:

| Choice | Rationale |
|---|---|
| No V1 database | Spec defers persistence to V2 alongside Keap. Stripe Dashboard is authoritative for V1. Adding a DB now would land V2 scope in V1. |
| No webhook in V1 | Same reasoning. Webhook becomes load-bearing only once an external system (DB, Keap, custom emails) needs notification. |
| Vercel hosting | Free Hobby tier covers POC volume; native Next.js integration; preview URLs per branch; available as Spec Kit skill set. |
| Tailwind v4 over hand-rolled CSS | Standard Next.js default; CSS variables for brand tokens still drive the visual system. |
| zod for payload validation | Tiny dependency, prevents the most common create-session abuse vectors (junk price IDs, malformed shipping). |
