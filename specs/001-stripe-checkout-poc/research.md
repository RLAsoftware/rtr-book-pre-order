# Phase 0 Research: Custom Stripe Checkout Page (V1 POC)

**Date**: 2026-05-25
**Sources**: Stripe docs (`docs.stripe.com`) via Context7 lookups on 2026-05-25, Next.js docs, Vercel docs, and the CLAUDE.md project memory.

Each section below: a decision, why it was made, and what alternatives were rejected.

---

## R-01 — Stripe integration pattern: PaymentIntent + Payment Element (deferred amount)

**Decision**: Use Stripe's **PaymentIntent API** with the **Payment Element** in *deferred-intent mode*. The Payment Element mounts on page load with `{ mode: 'payment', amount, currency }` (no `clientSecret` yet). When the buyer changes tier or add-on, the client calls `elements.update({ amount })` — pure client-side, no round trip. On Pay click, the client POSTs the selection to `/api/checkout-session`; the server validates the Price IDs against the live Stripe catalog, computes the total from those Prices server-side, creates a PaymentIntent with that amount + itemized metadata, returns the PaymentIntent `clientSecret`. The client then calls `stripe.confirmPayment({ elements, clientSecret, confirmParams: { return_url } })` to capture the charge.

**Rationale (revised 2026-05-25 during Phase 4 implementation)**:

The original decision was Checkout Sessions API with `ui_mode: 'elements'`. That recommendation holds for many use cases — but does not fit this spec's UX:

- The reference image shows the Payment Element mounted from page load (card fields visible alongside name/address). Checkout Sessions requires the `clientSecret` to exist at mount time, which means we'd need to (a) create a Session on page load with a default selection and `update` it on every radio click (extra round trips) or (b) split the form into "Continue to Payment" → reveal Payment Element (two-step UX that breaks the single-page reference layout).
- PaymentIntent's *deferred-intent* mode is purpose-built for "custom UI with dynamic cart." `elements.update({ amount })` is a client-only call. The server only sees the request once, at confirm time.
- The benefits cited for Sessions still hold in this revised approach, just achieved differently:
  - **Anti-tampering**: Client sends Price IDs (not amounts). Server validates them against the live Stripe catalog, computes the total, and creates the PaymentIntent with that server-computed amount. Identical guarantee.
  - **Source of truth in Stripe**: Same — Products + Prices live in Stripe; metadata captures tier SKU + add-on identifier for Dashboard visibility.
  - **Wallet auto-surfacing**: The Payment Element auto-surfaces Apple Pay / Google Pay regardless of whether it's driven by a Session or a PaymentIntent.
  - **Receipts**: PaymentIntent supports `receipt_email` for Stripe's default receipt — same as Session.

**What we give up by switching from Sessions**:

- Native `optional_items` (not used — we control add-on UX ourselves).
- Native tax/discount/shipping wiring (not used in V1; revisit for V2 if needed — see R-10).
- Built-in Stripe Dashboard line-item view (with PaymentIntent, line items appear in `metadata`, not as discrete Line Items; sufficient for daily fulfillment per the spec, but if Dashboard line-item polish becomes load-bearing in V2 we can migrate or duplicate into `latest_charge.invoice` data).

**Alternatives reconsidered & still rejected**:

- **Checkout Sessions with mount-time creation + update on radio change**: Doubles round trips and adds an `/api/update-session` endpoint. More moving parts for no spec benefit.
- **Checkout Sessions with two-step UX**: Card form revealed only after a "Continue to Payment" click. Diverges from reference image.
- **Embedded Checkout (`ui_mode: 'embedded'`)**: Stripe-hosted iframe. Loses custom UI.
- **Hosted Checkout (full redirect)**: Loses custom UI entirely.
- **Payment Links**: Same as hosted — no custom UI.

**Endpoint naming preserved**: The user-facing route stays `POST /api/checkout-session` (it represents "the session of someone checking out," not specifically a Stripe `Checkout.Session` object). The internal helper is `lib/stripe/payment-intent.ts`. This means V2 can swap the implementation back to Stripe Checkout Sessions (e.g., once we want native tax handling) without changing the URL surface seen by the client.

---

## R-02 — Source of truth for product catalog: Stripe Products + Prices, fetched live

**Decision**: All product display data (name, description, price, image) comes from Stripe via `stripe.products.list({ active: true, expand: ['data.default_price'] })`. Tier vs. add-on classification is done via a Stripe **Product metadata** field (recommended key: `category` with values `tier` or `addon`). SKU comes from a `sku` metadata field on each tier Product. The Next.js server component fetches the catalog at request time.

**Rationale**:

- Honors FR-009 (no hardcoded catalog).
- Derick can change names, prices, or activate/deactivate Products in the Stripe Dashboard without a code deploy.
- Filtering and ordering happen in our `lib/stripe/catalog.ts` normalizer — Stripe Product order isn't guaranteed, so we sort tiers by SKU rank (1, 10, 25, 50, 100).
- Server-side fetch means we're not exposing the Stripe secret key to the client and we avoid CORS.

**Cache strategy**: Next.js `fetch` cache with `revalidate: 60` is plenty for POC. Stripe API rate limits aren't a concern at POC volume.

**Alternatives considered & rejected**:

- **Hardcode catalog in a TS file**: Violates FR-009. Also forces a redeploy for any price change — exactly what we're avoiding.
- **Catalog in a separate JSON file in the repo**: Same problem, just slower.
- **Webhook-driven catalog cache in a DB**: Over-engineered for V1 (we'd need a DB just for this) and Stripe's `products.list` is fast enough.

---

## R-03 — Application framework: Next.js 15 App Router

**Decision**: Next.js 15 App Router with React 19, TypeScript, Tailwind v4. Single repo at the project root.

**Rationale**:

- The page needs both server-side work (Stripe Secret Key, Session creation) and rich client-side interactivity (Payment Element, live total updates). Next.js gives both in one project.
- Native Vercel deploy story; preview URLs per branch ship out of the box.
- `@stripe/react-stripe-js` has a first-class React integration with the Payment Element — no integration glue.
- Matches CLAUDE.md memory direction: "WordPress/Elementor sales page + custom Stripe checkout." This is the "custom Stripe checkout" half.
- Available `vercel:*` skills in this session further reduce deploy friction.

**Alternatives considered & rejected**:

- **Plain HTML + a single serverless function**: Minimum code, but maintaining vanilla JS for a multi-section form with live state updates costs more than it saves.
- **Astro**: Great for content-heavy sites; checkout is interactive-heavy. Doesn't earn its keep here.
- **Remix**: Reasonable alternative but loses the Vercel preset advantage and the team's existing Next.js familiarity.
- **WordPress plugin embedded in Elementor**: Couples the checkout to WordPress's lifecycle and limits styling. The sales page stays in WordPress; the checkout is a standalone subdomain.

---

## R-04 — Hosting: Vercel on `checkout.ryanlevesque.net`

**Decision**: Deploy to Vercel (Hobby tier acceptable for POC). Primary domain: `checkout.ryanlevesque.net` (CNAME to `cname.vercel-dns.com`). Branch previews on Vercel's auto-generated URLs for QA.

**Rationale**:

- HTTPS by default — Apple Pay requirement.
- Free for POC volume.
- One-command deploy via the `vercel:deploy` skill set already available in this session.
- `ryanlevesque.net` is Ryan-owned per CLAUDE.md; `checkout.*` is the natural subdomain. CLAUDE.md explicitly forbids subdirectory setups (would need proxy/headless infra).

**Open**: Final confirmation that `checkout.ryanlevesque.net` (vs. `pay.*`, `order.*`, etc.) is the chosen subdomain — small decision, defaulting to `checkout`.

**Alternatives considered & rejected**:

- **Cloudflare Pages / Netlify**: Workable but loses the `vercel:*` skill leverage we already have in this session.
- **Same host as WordPress**: Couples deploy lifecycles and complicates SSL/subdomain config.

---

## R-05 — Apple Pay & Google Pay enablement

**Decision**: Apple Pay and Google Pay surface automatically through the Payment Element when the Checkout Session is created with the `card` payment method enabled (default) and the buyer is on a supported browser. Per Stripe docs: *"Wallets like Apple Pay and Google Pay appear when the Checkout Session includes the card payment method and the customer uses a supported platform."*

**Required Apple Pay setup**:

1. Derick verifies the production domain in Stripe Dashboard → Settings → Payment methods → Apple Pay → Verify domain.
2. Stripe gives us a verification file. Place it at `public/.well-known/apple-developer-merchantid-domain-association` so it's served at `https://checkout.ryanlevesque.net/.well-known/apple-developer-merchantid-domain-association`.
3. Click "Verify" in Stripe Dashboard.

Required for test mode too if testing on a real device/browser.

**Required Google Pay setup**:

- No domain verification step. Just ensure `card` is enabled on the Session. Google Pay button will appear on Chrome / Android when supported.

**Alternatives considered & rejected**:

- **Express Checkout Element** (separate element rendering wallet buttons before the rest of the form): Useful if we wanted wallets above the fold; not required for parity with the reference image, and adds a second element to manage. Skipping for V1.

---

## R-06 — Order persistence & confirmation: none in V1

**Decision**: No application database. No webhook handler. The confirmation page reads `?session_id=...` from Stripe's `return_url` and calls `stripe.checkout.sessions.retrieve(id, { expand: ['line_items'] })` server-side to render the confirmation state. The Stripe Dashboard is the authoritative order record.

**Rationale**:

- Matches spec FR-023: V1 must not require application-side persistence.
- Matches user's stated success bar: "$1 test purchases work and the logic works."
- V2 will add a webhook handler (`checkout.session.completed`) and an order database alongside the Keap integration. Building that infra in V1 would land V2 scope early without solving any V1 problem.

**Note**: Because there's no DB, the confirmation page does NOT survive a browser closing mid-flight. The user can still see the order in their Stripe receipt email and we can see it in the Dashboard. This is acceptable for V1 per spec edge case "browser closes during payment."

**Alternatives considered & rejected**:

- **JSON file log via webhook**: Marginal benefit (V2 still rewrites it), adds infra complexity. Skipped.
- **Vercel KV / Postgres for orders**: Real V2 path, deliberately deferred.

---

## R-07 — Form validation strategy

**Decision**: Lean client-side validation using React state + the browser's built-in constraint validation (`required`, `type="email"`, `pattern` where useful). On submit, the create-session request body is validated server-side with `zod`. Failures return 400 with field-level error info.

**Rationale**:

- The Payment Element handles its own validation for card/wallet inputs.
- Heavy form libraries (React Hook Form, Formik) aren't worth their weight for a single-page form with ~8 fields.
- `zod` on the server is the actual defensive layer — client validation is for UX, not security.

**Alternatives considered & rejected**:

- **React Hook Form + zod resolver**: Reasonable if the form grows. Premature for V1 size.
- **No server-side validation**: Unacceptable — the server endpoint is internet-facing.

---

## R-08 — Styling: Tailwind v4 + brand-token CSS variables

**Decision**: Tailwind v4 (default in Next 15) for layout/utility, with `app/globals.css` defining CSS custom properties sourced from `branding/brand-tokens.md`. Tailwind config maps theme tokens to those CSS variables so utilities like `bg-surface-light` and `text-primary` resolve to the brand colors.

**Rationale**:

- Brand tokens (off-white, off-black, orange, text-primary) live in `branding/brand-tokens.md` as the source of truth. CSS variables let us change tokens without touching component code.
- Fonts: Inter loaded via Next.js `next/font/google`. P22 Mackinac Pro — Derick to confirm hosting source (Adobe Fonts or self-hosted woff2) and add it via `next/font/local`; this is tracked in `branding/brand-tokens.md` open items.

**Alternatives considered & rejected**:

- **CSS Modules**: More boilerplate, no real win at this size.
- **shadcn/ui**: Useful when we need a component library; this page is bespoke layout, not a component-heavy app. (We do have the `vercel:shadcn` skill if scope grows.)

---

## R-09 — Anti-tamper & rate limiting

**Decision**:

- Server NEVER trusts client-supplied amounts. The create-session endpoint accepts only Price IDs (validated against the live Stripe catalog before Session creation), contact, and shipping fields. The total is computed by Stripe from `line_items`.
- Basic rate limit on the create-session endpoint via Vercel Edge Middleware (or Vercel-provided rate limiting): e.g., 10 sessions per IP per minute. Prevents nuisance.
- The catalog API is read-only and safe to expose; no rate limit needed for V1.

**Rationale**: Cheap, standard, removes the most obvious abuse vectors before they exist.

---

## R-10 — Out-of-scope confirmations

Reaffirming what was deferred in the spec, with the rationale captured here so V2 planning starts from the right place:

| Deferred to V2 | Why deferred from V1 |
|---|---|
| Keap CRM sync | Spec V1 success bar doesn't need it. Webhook + Keap API call land together in V2. |
| Server-side order DB | Same — Stripe Dashboard suffices for V1. |
| Webhook handler | No downstream system needs it in V1. |
| Tax calculation | Open question for the business; placeholder $0 acceptable for POC. |
| Internationalization | US-only POC. |
| Custom email receipts | Stripe's default is fine for POC. |
| Refund/cancel UX | Out of scope per spec. |
| Production keys | Test mode only for V1. |

---

## NEEDS CLARIFICATION

None. All decisions above are made with reasonable defaults; any overrides Derick wants can be applied on review.
