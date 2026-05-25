# Quickstart: Custom Stripe Checkout Page (V1 POC)

**Audience**: Derick, or anyone (including future Claude sessions) picking this up to do local dev or deploy.

This walks from "nothing on this machine" to "$1 test purchase completes locally" then to "deployed on `checkout.ryanlevesque.net`."

---

## Prerequisites

- Node 20+ (Vercel default), pnpm 9+ or npm 10+.
- A Stripe account with test mode enabled. Test-mode publishable + secret keys ready at https://dashboard.stripe.com/test/apikeys.
- Stripe CLI installed (`brew install stripe/stripe-cli/stripe` on macOS) — used to forward webhook events in V2 and helpful in V1 for inspecting Sessions.
- Vercel CLI (`npm i -g vercel`) for previews and prod deploy. The `vercel:*` skill set in this session can drive most of this without typing the CLI directly.

---

## Step 1 — Create the Stripe product catalog (test mode)

In Stripe Dashboard → Products (test mode), create these **8 Products** with `$1.00 USD` one-time `default_price`:

| Product name | Metadata: `category` | Metadata: `sku` |
|---|---|---|
| Launch bundle only | `tier` | `RTR-BUNDLE-1` |
| Launch bundle + 10 hardbacks | `tier` | `RTR-HC-10` |
| Launch bundle + 25 hardbacks | `tier` | `RTR-HC-25` |
| Launch bundle + 50 hardbacks | `tier` | `RTR-HC-50` |
| Launch bundle + 100 hardbacks | `tier` | `RTR-HC-100` |
| RTR Agency | `addon` | (none) |
| Ryan Mastermind | `addon` | (none) |
| Ryan 101 VIP | `addon` | (none) |

Why the metadata: the app filters tiers vs. add-ons by `metadata.category` and pre-selects tiers via URL by `metadata.sku`. See `lib/stripe/catalog.ts`.

---

## Step 2 — Scaffold the Next.js project

From the repo root (`/Users/derickstrydom/Desktop/01. Projects/The Digital Contrarian/Book Funnel/Pre-Orders`):

```bash
pnpm create next-app@latest . \
  --typescript --tailwind --eslint --app --src-dir=false \
  --import-alias "@/*" --no-git --use-pnpm
```

(Or accept the interactive defaults; the only opinionated choices are App Router, TS, Tailwind, no `/src`.)

Install the Stripe deps:

```bash
pnpm add stripe @stripe/stripe-js @stripe/react-stripe-js zod
pnpm add -D vitest
```

---

## Step 3 — Environment variables

Create `.env.local` (gitignored by Next.js scaffold):

```
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
PUBLIC_BASE_URL=http://localhost:3000
```

`PUBLIC_BASE_URL` is used to build the Stripe `return_url`. In Vercel set it to the production URL.

Add `.env.local` to `.gitignore` if Next.js's default didn't (it does).

---

## Step 4 — Implement per the plan + contracts

Build out the directory tree from [plan.md → Project Structure](./plan.md#source-code-repository-root). The contracts:

- [GET /api/catalog](./contracts/catalog.md)
- [POST /api/checkout-session](./contracts/create-session.md)

Helpful Stripe doc references for implementation:

- Stripe Custom Checkout (`ui_mode: 'elements'`): https://docs.stripe.com/payments/quickstart-checkout-sessions
- Payment Element React binding: https://docs.stripe.com/stripe-js/react#payment-element
- Session retrieve for confirmation page: https://docs.stripe.com/api/checkout/sessions/retrieve

This quickstart deliberately does NOT include code — that's the implementation step. `/speckit-tasks` should generate the implementation task list from this plan.

---

## Step 5 — Run locally

```bash
pnpm dev
# Then open http://localhost:3000/checkout
```

Smoke test:

1. Confirm all 5 tier radio cards render with their Stripe Product names and `$1.00` prices.
2. Confirm 4 add-on radios render: "No add-on" selected, plus the 3 named add-ons.
3. Toggle a tier — total updates.
4. Toggle an add-on — total updates.
5. Fill the form, hit Pay, use Stripe test card `4242 4242 4242 4242` (any future expiry, any 3-digit CVC, any 5-digit ZIP).
6. Confirmation page should load showing the order reference and selected items.
7. Verify in Stripe Dashboard (test mode) that the Session shows up with both line items (if you added an add-on) and your shipping/contact in metadata.

Decline test:

- Use `4000 0000 0000 0002` to trigger a generic decline. Confirm the Payment Element shows the decline inline and no charge appears in Stripe.

---

## Step 6 — Apple Pay domain verification (required before testing wallets)

For Apple Pay to show in the Payment Element on Safari, the domain serving the page must be verified in Stripe.

For local dev: Apple Pay does NOT work on `localhost`. Test wallets on a Vercel preview URL or production instead.

For Vercel preview/prod:

1. In Stripe Dashboard → Settings → Payment methods → Apple Pay → Add new domain → enter `checkout.ryanlevesque.net` (and any Vercel preview domain you also want verified).
2. Stripe gives a file at a URL like `https://stripe.com/files/.../apple-developer-merchantid-domain-association`.
3. Download it. Place it at `public/.well-known/apple-developer-merchantid-domain-association` in this repo.
4. Deploy. Verify at the domain. Stripe will mark it verified.

Google Pay needs no verification step.

---

## Step 7 — Deploy to Vercel

If using the `vercel:deploy` skill in Claude Code, just invoke it. Otherwise:

```bash
vercel link        # First time only — link this directory to a Vercel project
vercel env add STRIPE_SECRET_KEY production
vercel env add NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY production
vercel env add PUBLIC_BASE_URL production    # https://checkout.ryanlevesque.net
vercel deploy --prebuilt    # Preview first
vercel deploy --prod        # Promote when happy
```

Then add the custom domain in Vercel Dashboard → the project → Domains → add `checkout.ryanlevesque.net`. Vercel shows the CNAME target; add a CNAME record on `ryanlevesque.net` DNS pointing `checkout` to `cname.vercel-dns.com`.

---

## Step 8 — Sign off V1 against spec.md success criteria

Run through [spec.md → Success Criteria](./spec.md#measurable-outcomes) SC-001 through SC-007 manually. Document any deviations.

When all green: V1 is done. Next: kick off V2 spec (webhook + order DB + Keap).

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `/checkout` shows "Checkout temporarily unavailable" | No active tier Products in Stripe, or wrong `metadata.category` value | Confirm 5 tier Products in Stripe Dashboard each have `metadata.category=tier`. |
| Tier shown but URL pre-select doesn't work | `metadata.sku` missing or misspelled on Product | Check Product metadata; must match exactly one of `RTR-BUNDLE-1`, `RTR-HC-(10\|25\|50\|100)`. |
| Apple Pay button not appearing | Testing on `localhost`, or domain not verified, or browser/device unsupported | Test on Vercel URL + Safari with Apple Pay set up. |
| `Cannot use 'in' operator to search for 'client_secret'` | Forgot `ui_mode: 'elements'` when creating Session | Add it to the Session create call. |
| `IntegrationError: Mounting on a node that already contains element` | React 19 strict mode double-invoking Element creation | Memoize `Elements` props; ensure clientSecret only set once. |
| 422 `unknown_price` on Pay | Stale page; user kept tab open while you edited products in Stripe | Refresh; re-fetch catalog. Expected per spec edge case. |
