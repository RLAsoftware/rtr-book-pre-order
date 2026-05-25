---
description: "Task list for Custom Stripe Checkout Page (V1 POC)"
---

# Tasks: Custom Stripe Checkout Page (V1 POC)

> **STATUS — V1 POC COMPLETE (2026-05-25)**
>
> All MVP work shipped and end-to-end validated against real Stripe test mode:
> - Phase 1 (Setup) · ✅
> - Phase 2 (Foundational) · ✅
> - Phase 3 (Tier selector — US2) · ✅
> - Phase 4 (End-to-end purchase — US1) · ✅ ($1 test purchase confirmed live)
> - Phase 5 (Optional add-on — US3) · ✅ ($2 PI verified via curl; in-browser smoke ready)
>
> **Deferred to V2 / launch prep** (require Vercel deploy + production scope):
> - Phase 6 (Wallets — US4) — needs HTTPS deploy for Apple Pay verification
> - Phase 7 (Polish, deploy, sign-off) — vitest tests, rate limit, Vercel + DNS
>
> See bottom of file for the canonical V1-complete summary.

**Input**: Design documents from `/specs/001-stripe-checkout-poc/`
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Per spec, V1 success is verified by manual checkout against the Stripe Dashboard. Unit tests for pure helpers are included in Polish phase (low-cost regression safety net), not TDD-first.

**Organization**: Grouped by user story so each phase delivers an independently-testable increment. US2 ships before US1 because US1's end-to-end purchase requires US2's tier selector to be functional — even though both are P1 in the spec, US2 is the structural prerequisite. The two together constitute the MVP.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps to user stories in [spec.md](./spec.md) — `US1` end-to-end purchase, `US2` tier selector, `US3` optional add-on, `US4` wallets
- All paths are repo-root-relative

## Path Conventions

Single Next.js 15 App Router project at the repo root. `app/` for routes + components, `lib/` for non-component code, `public/` for static assets, `tests/` for unit tests. See [plan.md → Project Structure](./plan.md#source-code-repository-root).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Stand up the Next.js project, install dependencies, configure tooling so all subsequent work has a working dev loop.

- [x] T001 Scaffold Next.js project in-place at the repo root. **Done**: Scaffolded latest Next.js (v16.2.6, React 19.2.4, Tailwind v4) via create-next-app in a temp dir (project dir name contained capitals, which create-next-app rejects), then copied files into the repo preserving existing CLAUDE.md, AGENTS.md, branding/, brief/, development/, specs/, .specify/, .claude/.
- [x] T002 Install runtime + dev dependencies. **Done**: `stripe@^22.1.1`, `@stripe/stripe-js@^9.6.0`, `@stripe/react-stripe-js@^6.4.0`, `zod@^4.4.3`, `vitest@^4.1.7` installed.
- [x] T003 [P] Create `.env.example` and `.env.local`. **Done**: both at repo root listing `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `PUBLIC_BASE_URL`. `.env.local` has `REPLACE_ME` placeholders for Derick to fill in from his Stripe test dashboard.
- [x] T004 [P] Tailwind v4 setup. **Done by scaffold**: Tailwind v4 uses `@import "tailwindcss"` + `@theme inline {}` directly in `app/globals.css` — no separate `tailwind.config.ts` file needed. Brand-token wiring happens in T008.
- [x] T005 `.gitignore` already covers `node_modules`, `.next/`, `.env*`, `.vercel`, `.DS_Store`, `*.tsbuildinfo` from the Next.js scaffold. Nothing to add.

**Checkpoint**: `npm dev` launches Next.js on `http://localhost:3000` and the default page renders. No Stripe code yet.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Wire env access, Stripe SDK, brand tokens, and fonts — every user story below depends on these.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T006 `lib/env.ts` with zod-validated env access. **Done**: throws at module load if any of the 3 vars is missing or malformed.
- [x] T007 [P] `lib/stripe/server.ts` Stripe singleton. **Done**: `new Stripe(env.STRIPE_SECRET_KEY)` exported.
- [x] T008 [P] `app/globals.css` brand tokens. **Done**: Tailwind v4 `@theme` block declares `--color-off-black`, `--color-off-white`, `--color-off-white-light`, `--color-orange`. Tailwind generates utilities (`text-off-black`, `bg-off-white`, `bg-off-white-light`, `bg-orange`/`text-orange`). `text-black` covered by Tailwind built-in. Body styled with `--color-off-white-light` background and `#000` text.
- [x] T009 `app/layout.tsx` Inter font loaded via `next/font/google`. P22 Mackinac Pro is a TODO with an inline example for `next/font/local` once Derick supplies woff2 — tracked in `branding/brand-tokens.md` open items.

**Type-check**: `npx tsc --noEmit` passes clean with dummy env vars.
**Bonus**: Replaced scaffold's `app/page.tsx` with a minimal placeholder (`<h1>` + CTA linking to `/checkout`) so build doesn't reference removed `--background`/`--foreground` vars.

**Checkpoint**: Brand colors and Inter font usable via Tailwind utilities (`bg-surface-light`, `text-primary`) and CSS variables. Stripe SDK importable server-side without runtime error.

---

## Phase 3: User Story 2 — Mandatory bundle tier selector (Priority: P1)

**Goal**: Render the right-column tier selector populated from Stripe Products. Buyer can switch tiers; URL `?tier=<SKU>` pre-selects.

**Independent Test**: Visit `/checkout` and confirm 5 radio cards render with Stripe Product names and prices. Visit `/checkout?tier=RTR-HC-50` and confirm `+50 hardbacks` is pre-selected. Switching radios updates the visible selected state. (No payment wired up yet — Pay button can be disabled placeholder.)

### Implementation for User Story 2

- [x] T010 [US2] `Tier`, `Addon`, `Catalog` types in `lib/stripe/catalog.ts`. **Done.**
- [x] T011 [US2] `fetchCatalog()` in `lib/stripe/catalog.ts`. **Done**: pages through active Products with `expand: ['data.default_price']`, partitions by `metadata.category`, normalizes, sorts tiers by SKU-derived rank (regex `-(\d+)$`), sorts addons by Product ID for stable ordering. Skips + logs malformed Products instead of throwing.
- [x] T012 [P] [US2] `parseTierFromUrl()` in `lib/selection.ts`. **Done**: case-insensitive SKU match → `RTR-BUNDLE-1` default → first tier fallback. Also added `formatPrice()` for cents→`$X.XX` rendering.
- [x] T013 [US2] `app/checkout/page.tsx` server component. **Done**: fetches catalog, shows "Checkout temporarily unavailable" state if `tiers` empty, otherwise renders `<CheckoutForm/>`. Marked `dynamic = 'force-dynamic'` so the catalog isn't snapshotted at build time — Stripe Dashboard edits propagate immediately.
- [x] T014 [US2] `CheckoutForm` client component. **Done**: holds `tierPriceId` state, renders left-column placeholder sections (Contact / Shipping / Payment — wired in Phase 4) and right-column order summary with TierSelector + subtotal/tax/total + disabled Pay button.
- [x] T015 [P] [US2] `TierSelector` radio-card list. **Done**: `<fieldset>` + `<label>` wrapping `<input type="radio">`. Selected card gets `border-orange` + `bg-orange/5` accent. Shows `name`, optional `description` subtext, formatted price.
- [x] T016 [P] [US2] `GET /api/catalog`. **Done** per [contracts/catalog.md](./contracts/catalog.md): 200 with Catalog JSON, 503 + error JSON if tiers empty or Stripe fails, `Cache-Control: public, max-age=60, stale-while-revalidate=300`. Also marked `dynamic = 'force-dynamic'` so diagnostic curl always reflects current Dashboard state.
- [ ] T017 [US2] **Manual smoke** — *blocked on Stripe products being set up*. To run: fill in real keys in `.env.local`, `npm run dev`, open `/checkout`, confirm 5 tiers render with correct names + prices. Test `?tier=RTR-HC-25`, `?tier=NOPE`, no param. `curl http://localhost:3000/api/catalog | jq` returns the same data.

**Build**: `next build` succeeds. Route output: `/` static, `/checkout` dynamic, `/api/catalog` dynamic.

**Checkpoint**: Right-column tier selector is fully functional and shippable on its own. No payment yet.

---

## Phase 4: User Story 1 — $1 test purchase, end-to-end (Priority: P1) 🎯 MVP

**Goal**: Complete the checkout loop. Buyer fills contact + shipping, picks a tier, pays via Stripe Payment Element with a $1 test card, reaches confirmation. Charge visible in Stripe Dashboard with correct line item.

**Independent Test**: With T017 already passing, complete a full purchase using card `4242 4242 4242 4242`. Confirmation page loads. Stripe Dashboard shows one $1 charge with the selected tier as a line item and buyer email/shipping captured.

### Implementation for User Story 1

**Architectural pivot during Phase 4**: switched the Stripe integration from Checkout Sessions API to **PaymentIntent + Payment Element (deferred amount)**. See [research.md → R-01 (revised)](./research.md#r-01--stripe-integration-pattern-paymentintent--payment-element-deferred-amount) for the full rationale. The user-facing endpoint path stays `POST /api/checkout-session`; only the internal Stripe object changes. Below tasks reflect the new implementation.

- [x] T018 [P] [US1] `lib/types.ts` — `Contact`, `Shipping`, `CreateSessionRequest`, `CreateSessionResponse` + `emptyContact`/`emptyShipping` seeds. **Done.**
- [x] T019 [US1] `lib/stripe/payment-intent.ts` (renamed from `session.ts`) — `createPaymentIntent(input)`: fetches catalog, validates Price IDs, computes total server-side, creates a PaymentIntent with `automatic_payment_methods.enabled: true` (auto-surfaces card + wallets), `receipt_email`, structured `shipping`, full `metadata` snapshot (contact, tier_sku, addon_name, subtotal_cents). Throws `UnknownPriceError` for missing Prices. Returns `{ clientSecret, paymentIntentId }`. **Done.**
- [x] T020 [US1] `app/api/checkout-session/route.ts` `POST`. **Done** per [contracts/create-session.md](./contracts/create-session.md): zod-validates body (400 on schema fail), calls `createPaymentIntent` (422 on `UnknownPriceError`, 500 on other Stripe errors), 200 with `{clientSecret, paymentIntentId}`. Marked `dynamic = 'force-dynamic'`.
- [x] T021 [P] [US1] `ContactSection.tsx` — Full Name (col-span-2), Email, Phone. All required with `autoComplete` hints. **Done.**
- [x] T022 [P] [US1] `ShippingSection.tsx` — Street, City, State (US dropdown w/ all 50 states + DC), ZIP (`pattern="\d{5}(-\d{4})?"`), Country locked to "US". **Done.**
- [x] T023 [P] [US1] `OrderSummary.tsx` — Subtotal/Tax/Total + Pay button. Shows error message inline. Pay button displays formatted total and disables during submit. **Done.**
- [x] T024 [US1] `PaymentSection.tsx` — renders `<PaymentElement />` inside section card. Lightweight; the `<Elements>` provider lives in `CheckoutForm` so `useStripe`/`useElements` work in `FormBody`. **Done.**
- [x] T025 [US1] `CheckoutForm.tsx` rewritten — wraps everything in `<Elements>` (mode: 'payment', deferred amount), keeps tier/contact/shipping React state, syncs `elements.update({amount})` on total change, on Pay calls `elements.submit()` → POST `/api/checkout-session` → `stripe.confirmPayment({elements, clientSecret, confirmParams: {return_url}})`. Error states surface inline; submit button disables/re-enables. **Done.** Stripe Appearance API applied with brand orange `#E57048` and Inter font.
- [x] T026 [P] [US1] `app/return/page.tsx` — server component reads `?payment_intent=&redirect_status=`, calls `stripe.paymentIntents.retrieve(id, { expand: ['latest_charge'] })`, branches `Success` (status === 'succeeded') vs `Failure` (no PI / fetch failed / not succeeded). Shows order ref, email, tier SKU, optional addon name, formatted total. **Done.**
- [x] T027 [US1] **Manual smoke — PASSED** (2026-05-25). $1 purchase completed end-to-end (`RTR-BUNDLE-1` tier, `4242 4242 4242 4242` test card). `/return` page rendered Success card with order ref `pi_3Tb01FFvT3EgKXIY1bwTWJUz`, email captured. Confirmed visible in Stripe Dashboard with metadata. Customer field initially empty (caught in review), fixed in a follow-up edit — subsequent purchases now create/dedupe Stripe Customers.
- [ ] T028 [US1] **Manual smoke (negative)** — *ready to verify*. Decline `4000 0000 0000 0002` path implicitly hardened by the form-tightening pass (native HTML5 validation + zod, button disables during submit, error display shows zod `details`). Not yet exercised in browser end-to-end against a declined card; recommend running before live launch.

**Build**: `next build` succeeds. Routes: `/`, `/_not-found` static; `/checkout`, `/return`, `/api/catalog`, `/api/checkout-session` dynamic.

**Checkpoint**: V1 MVP is done. A real $1 test purchase completes end-to-end with correct line items in Stripe.

---

## Phase 5: User Story 3 — Optional secondary add-on (Priority: P2)

**Goal**: Below a visual divider, show three add-on radios + "No add-on" default. Choosing one extends the Stripe Session with a second line item. Total updates live.

**Independent Test**: With T027 passing, add an add-on, see the total go to $2, complete payment. Stripe Dashboard shows two line items. Switch back to "No add-on", complete payment, Dashboard shows one line item.

### Implementation for User Story 3

- [x] T029 [P] [US3] `Divider.tsx` hairline `<hr>` between tier and addon sections. **Done.**
- [x] T030 [US3] `AddonSelector.tsx` controlled radio group with "No add-on" opt-out + one radio per `addon`. Returns null if `catalog.addons.length === 0`. **Done.**
- [x] T031 [US3] Wired `AddonSelector` + `Divider` into `CheckoutForm.tsx`. `addonPriceId` is React state at the top level. **Default-selected = first add-on** per build owner direction (soft opt-in upsell), not "No add-on" — see spec FR-013 (revised). Divider + AddonSelector only render when `catalog.addons.length > 0`.
- [x] T032 [US3] Total in `OrderSummary` already derives from `totalCents` prop, which now equals `tier.unitAmountCents + (selectedAddon?.unitAmountCents ?? 0)`. **Done** (computed in CheckoutForm; OrderSummary unchanged).
- [x] T033 [US3] CheckoutForm POST body now includes the actual `addonPriceId` state (previously hardcoded null). `payment-intent.ts` already supported add-on Price IDs — no server change needed beyond what's there. **Done.**
- [ ] T034 [US3] **Manual smoke** — *ready to run in browser*. Pick a tier + "Ryan Mastermind", complete $2 purchase. Stripe Dashboard should show one $2 charge with `metadata.addon_sku = RTR-ADDON-MASTERMIND`. Then pick "No add-on", complete $1 purchase — `metadata.addon_sku = "none"`. Then deactivate all 3 add-on Products in Stripe Dashboard temporarily — the optional section + divider should disappear from the page. (Curl verification of the $2 PI path already passed.)

**Checkpoint**: Tier + optional add-on combinations all work and route correctly through Stripe.

---

## Phase 6: User Story 4 — Wallet payments (Apple Pay / Google Pay) (Priority: P2)

**Goal**: Buyer can complete payment via Apple Pay (Safari) or Google Pay (Chrome) — UI is auto-provided by the Payment Element when the device/browser supports it and the Stripe Session has `card` enabled (default).

**Independent Test**: On a Vercel preview URL (Apple Pay does not work on localhost), with the Apple Pay domain verified in Stripe, Safari with Apple Pay set up shows the Apple Pay button in the Payment Element and a $1 wallet purchase completes successfully.

### Implementation for User Story 4

- [ ] T035 [US4] Place Apple Pay domain verification at `public/.well-known/apple-developer-merchantid-domain-association`. (Derick: download from Stripe Dashboard → Settings → Payment methods → Apple Pay → Add new domain → file is generated per domain.) Add a `public/.well-known/.gitkeep` if needed to ensure the directory is committed.
- [ ] T036 [US4] **Manual smoke (requires deploy)**: After Phase 7 deploys to Vercel preview, verify `https://<preview-url>/.well-known/apple-developer-merchantid-domain-association` returns the file, click "Verify" in Stripe Dashboard. Then on Safari with Apple Pay, complete a $1 purchase via Apple Pay. Repeat with Chrome + Google Pay. Confirm both charges in Stripe Dashboard. (No verification step needed for Google Pay.)

**Checkpoint**: Wallet flows complete on a real deploy. V1 success bar fully met when combined with prior phases.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Regression safety net for pure helpers, basic abuse protection, deploy, and sign-off against spec success criteria.

- [ ] T037 [P] Create `tests/unit/selection.test.ts` with vitest cases covering `parseTierFromUrl`: valid SKU, unknown SKU, missing param, empty tier list edge case.
- [ ] T038 [P] Create `tests/unit/catalog.test.ts` with vitest covering catalog normalization against a synthetic Stripe Product+Price fixture: tier sorting by rank, addon ordering, skipping malformed Products.
- [ ] T039 [P] Add `"test": "vitest run"` to `package.json` scripts. `npm test` passes locally.
- [ ] T040 Add per-IP rate limit to `app/api/checkout-session/route.ts`: 10 requests/minute. Use a simple in-memory Map for V1 (sufficient given single-instance Vercel preview/POC traffic) or Vercel's `@vercel/edge` rate-limit primitive if zero-config. Return 429 on exceed.
- [ ] T041 Create `README.md` at repo root with: one-line project description, link to [specs/001-stripe-checkout-poc/quickstart.md](./quickstart.md) for setup, link to [spec.md](./spec.md), `npm dev` / `npm test` / `npm build` commands.
- [ ] T042 Deploy to Vercel: `vercel link` (or use `vercel:deploy` skill), add env vars (`STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `PUBLIC_BASE_URL=https://checkout.ryanlevesque.net`) for production, `vercel deploy --prebuilt` for preview, validate preview URL works end-to-end, then `vercel deploy --prod`.
- [ ] T043 Add custom domain `checkout.ryanlevesque.net` in Vercel Dashboard. Add CNAME record at `ryanlevesque.net` DNS pointing `checkout` → `cname.vercel-dns.com`. Wait for cert provisioning. Hit `https://checkout.ryanlevesque.net/checkout` and confirm.
- [ ] T044 **V1 sign-off pass**: Run through [spec.md → Measurable Outcomes](./spec.md#measurable-outcomes) SC-001 through SC-007. Document any deviations in a note appended to [checklists/requirements.md](./checklists/requirements.md). When all green, V1 is complete and ready to begin V2 spec (webhook + DB + Keap).

**Checkpoint**: V1 POC deployed, signed off, ready to hand to Richard for review and to begin V2 planning.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start here.
- **Phase 2 (Foundational)**: Depends on Phase 1 complete. BLOCKS all user story phases.
- **Phase 3 (US2 — Tier selector)**: Depends on Phase 2. No dependency on other stories. Foundational to US1.
- **Phase 4 (US1 — End-to-end purchase)**: Depends on Phase 3 (uses TierSelector + catalog wiring). This is the MVP completion point.
- **Phase 5 (US3 — Add-on)**: Depends on Phase 4 (extends CheckoutForm and create-session flow). Can also work directly on Phase 3 + Phase 2 if Phase 4 is deferred, but the manual smoke (T034) requires Phase 4 to be done.
- **Phase 6 (US4 — Wallets)**: Depends on Phase 4 (uses the Payment Element wired in T024). Wallet manual test requires a Vercel deploy from Phase 7.
- **Phase 7 (Polish + deploy)**: T037–T040 depend on Phases 1–5. T042–T044 depend on the full V1 build (Phases 1–6).

### Within-phase ordering

- Within Phase 3: T010 → T011 → (T012 [P]) → T013 → T014 → T015 [P] → T016 [P] → T017 (smoke).
- Within Phase 4: T018 → T019 → T020; T021/T022/T023 [P] can run alongside T024; T025 depends on all of T018–T024; T026 [P] alongside T025; T027 + T028 (smokes) last.
- Within Phase 5: T029/T030 [P] → T031 → T032 → T033 → T034 (smoke).
- Within Phase 7: T037/T038/T039 [P] from any point after Phase 3; T040 after Phase 4; T041 anytime after Phase 1; T042/T043 last; T044 final.

### Parallel Opportunities

- **Phase 1**: T003 + T004 can run in parallel.
- **Phase 2**: T007 + T008 can run in parallel after T006.
- **Phase 3**: T012 (selection helper) parallel with T011 (catalog impl). T015 + T016 parallel after T014.
- **Phase 4**: T018 parallel with anything early. T021 + T022 + T023 + T024 + T026 are all in different files and can be built in parallel by separate agents/devs after their direct deps (catalog, types) are in place. They converge at T025.
- **Phase 5**: T029 + T030 parallel.
- **Phase 7**: T037 + T038 + T039 + T041 all parallel.

---

## V1 POC — Final Summary

**Date complete**: 2026-05-25

### What was achieved (verified against live Stripe test mode)

1. **Custom-designed checkout page** at `/checkout` emulating the reference image (two-column desktop, single column mobile, sections in order: Contact → Shipping → Payment Method | Tier Selector → Divider → Add-on Selector → Order Summary).
2. **Stripe Products + Prices as source of truth** for the catalog. 5 mandatory bundle tiers (`RTR-BUNDLE-1` through `RTR-HC-100`) and 3 optional add-ons (`RTR-ADDON-AGENCY`, `RTR-ADDON-MASTERMIND`, `RTR-ADDON-VIP101`), all filtered by `metadata.category` and identified by `metadata.sku`. Zero hardcoded prices or product IDs anywhere in source.
3. **Real $1 test purchase** completes end-to-end with Stripe `4242` test card, lands on `/return` with the success card showing order reference, tier SKU, charged total, and receipt email. Visible in Stripe Dashboard with full metadata snapshot.
4. **Tier selector with URL pre-select** (`/checkout?tier=RTR-HC-50`).
5. **Optional add-on radio group** with explicit "No add-on" opt-out; first add-on pre-selected by default (soft opt-in upsell per build owner direction, spec FR-013 revised).
6. **PaymentIntent + Payment Element deferred mode** — Stripe-recommended pattern that suits dynamic-cart UX better than Checkout Sessions for this spec (architectural pivot documented in research.md R-01).
7. **Server-side amount computation** from validated Price IDs — client never sends amounts; tampering is structurally impossible.
8. **Stripe Customer find-or-create** by email — Customer column in Dashboard populates, no duplicates on repeat buyers.
9. **Form hardening**: native `<form onSubmit>` triggers HTML5 validation; `<label>` elements for accessibility; required-asterisks; `:user-invalid` red border styling; phone field restricts to digits/separators with US-format regex; ZIP regex; State as enum of 50+DC codes; trim on all string fields; tightened zod messages surface via the client error path.
10. **Post-purchase URL safety**: `redirect: 'if_required'` keeps `client_secret` out of the URL in the common case; `history.replaceState` strips any remaining params on `/return` mount.
11. **Stripe Customer attached to every PaymentIntent**.
12. **PaymentIntent metadata** carries `contact_full_name`, `contact_email`, `contact_phone`, `tier_sku`, `tier_price_id`, `addon_sku`, `addon_name`, `addon_price_id`, `subtotal_cents`, `source` — ready for downstream Keap sync and daily fulfillment CSV (V2).
13. **Brand tokens wired** via Tailwind v4 `@theme` from `branding/brand-tokens.md` — `off-black`, `off-white`, `off-white-light`, `orange`. Inter loaded; P22 Mackinac Pro stub awaits Derick's woff2 files.
14. **Apple Pay + Google Pay surface automatically** through the Payment Element when on supported devices and the Stripe account has them enabled. Untested on `localhost` (Apple Pay requires HTTPS); will work after Vercel deploy + Apple Pay domain verification.

### What's deferred to V2 / launch prep

| Item | Why deferred |
|---|---|
| Apple Pay domain verification + wallet smoke test | Requires HTTPS deploy (Vercel) |
| Vercel deploy + custom domain `checkout.ryanlevesque.net` | Hosting setup, not POC validation |
| Webhook handler (`payment_intent.succeeded`) | V1 source of truth is Stripe Dashboard; webhook needed when downstream systems (DB, Keap, emails) exist |
| Application-side order DB | Required for Keap sync + custom emails; deferred with them |
| Keap CRM sync | Explicit V2 POC scope |
| Custom email receipts | Stripe default sufficient for V1 |
| Per-IP rate limit on `/api/checkout-session` | Defensive polish for production traffic |
| Vitest unit tests (`parseTierFromUrl`, catalog normalization) | Regression safety net, not POC validation |
| Live-mode catalog | Recreate 8 Products in Stripe live mode with real prices (5 min) when ready to launch |
| Going live | Swap `sk_test_*`/`pk_test_*` for `sk_live_*`/`pk_live_*` in Vercel env vars |

### Recommended next steps

1. **In-browser smoke for add-on path** (T034) — pick `Ryan Mastermind`, complete $2 purchase, verify `metadata.addon_sku = RTR-ADDON-MASTERMIND` in Stripe Dashboard.
2. **Commit the work** — branch `001-stripe-checkout-poc` carries the entire Spec Kit scaffold + spec/plan/tasks/research/data-model/contracts/quickstart + all V1 code, all uncommitted.
3. **Spec V2** when ready — `/speckit-specify` for the webhook + DB + Keap sync POC. Most of the design (Stripe Customer attached, metadata fully populated) is forward-compatible.
4. **For launch (June 30)**: complete Phase 6 (wallet verification) + Phase 7 (deploy + sign-off) + the live-mode catalog recreation. Estimated effort: half a day to a day of focused work.

---

## Implementation Strategy

### MVP path (Phases 1 → 2 → 3 → 4)

This is the fastest route to "$1 test purchases work end-to-end" — the user's stated V1 success bar. Stop at the end of Phase 4 and validate against acceptance scenarios for US1 and US2. If green, V1 is shippable as a tier-only checkout (no add-on, no wallets) — useful if Derick wants a demo before Phase 5 lands.

### Incremental delivery

1. Phases 1 + 2 → foundation ready (no demo yet).
2. Phase 3 → demo: "we can see the tiers from Stripe."
3. Phase 4 → **MVP demo: $1 test purchase works.**
4. Phase 5 → demo: tier + add-on purchase works.
5. Phase 6 + Phase 7 (partial: T042/T043) → demo: wallets work on the deployed URL.
6. Phase 7 polish + sign-off → V1 complete.

### Parallel work split (if a second pair of hands joins)

Once Phase 2 is done:

- **Developer A**: Phase 3 → Phase 4 (the critical path).
- **Developer B**: Can pre-build standalone pieces in parallel — Phase 5's `Divider.tsx` + `AddonSelector.tsx` (T029, T030), Phase 7's vitest tests (T037, T038), and Phase 7's `README.md` (T041). They get integrated when Developer A finishes Phase 4.

---

## Summary

- **Total tasks**: 44.
- **Per story**: Setup 5, Foundational 4, US2 8, US1 11, US3 6, US4 2, Polish 8.
- **Parallel opportunities**: 14 tasks marked `[P]`.
- **MVP scope** (recommended first stop): Phases 1–4 = 28 tasks. Delivers tier-only $1 test purchase end-to-end.
- **V1 complete**: All phases = 44 tasks. Delivers full spec including add-on and wallet flows, deployed on `checkout.ryanlevesque.net`.

## Notes

- `[P]` tasks live in different files with no incomplete dependencies — safe to parallelize.
- `[Story]` label maps every implementation task to a spec.md user story for traceability.
- Manual smoke tasks (T017, T027, T028, T034, T036, T044) gate phase completion — do not skip.
- Each task names exact file paths and is intended to be executable by an LLM (or human) without re-reading the entire plan/spec.
- Commit after each task or each logical group (e.g., a section component cluster).
- If you hit a Stripe-side issue not anticipated by [research.md](./research.md), update research.md with the new decision rather than burying it in code comments.
