# Quickstart — Keap CRM Integration (Local Dev + End-to-End Test)

**Feature**: 002-keap-crm-integration
**Date**: 2026-05-26

> **Revision 2026-05-26**: Earlier version included Neon DB provisioning + a custom admin failure page. Removed in favor of Stripe Dashboard. This walkthrough is now shorter.

How to wire the integration locally, place a real (Stripe test mode) purchase, and confirm the buyer lands in Keap with the right tag and the follow-up automation fires.

Assumes you start from `master` (with V1 POC merged) and have checked out `002-keap-crm-integration`.

---

## Prerequisites

- Node.js 24 (matches Vercel default).
- Stripe CLI (`brew install stripe/stripe-cli/stripe`).
- A Keap Classic account with admin access.
- A **Service Account Key** for Keap REST (from Derick).
- The eight Keap tags created in Keap by the marketing operator (or by you):

  | Tier SKU         | Tag name (suggested)                |
  |------------------|-------------------------------------|
  | RTR-BUNDLE-1     | `RTR Pre-Order — Bundle Only`       |
  | RTR-HC-10        | `RTR Pre-Order — Bundle + 10 HC`    |
  | RTR-HC-25        | `RTR Pre-Order — Bundle + 25 HC`    |
  | RTR-HC-50        | `RTR Pre-Order — Bundle + 50 HC`    |
  | RTR-HC-100       | `RTR Pre-Order — Bundle + 100 HC`   |
  | Add-on SKU                | Tag name (suggested)            |
  | RTR-ADDON-AGENCY          | `RTR Add-on — Agency`           |
  | RTR-ADDON-MASTERMIND      | `RTR Add-on — Mastermind`       |
  | RTR-ADDON-VIP101          | `RTR Add-on — VIP 101`          |

  In Keap admin: **CRM → Settings → Tags**. Note each tag's **ID** (visible in the URL when you click it, e.g. `…/tags/4815`).

- One Keap **automation** linked to at least one of these tags as a trigger ("Apply tag" → send a follow-up email). Lets you confirm the email actually goes out.

---

## 1. Environment

Copy `.env.example` to `.env.local`. Fill in everything — `lib/env.ts` will refuse to boot the dev server if any required var is missing or malformed.

```bash
cp .env.example .env.local
# then edit .env.local with real values for every line
```

Minimum to get the dev server running:

- V1 vars (already in your existing `.env.local`): `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `PUBLIC_BASE_URL`.
- `STRIPE_WEBHOOK_SECRET` — see step 3.
- `KEAP_BASE_URL` (defaults to Infusionsoft if you omit).
- `KEAP_SERVICE_ACCOUNT_KEY`.
- All eight `KEAP_TAG_*` IDs.

---

## 2. Install dependencies

```bash
npm install
```

This feature adds no new runtime dependencies — only the existing ones from V1.

---

## 3. Start the Stripe webhook listener

In one terminal:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

The CLI prints:

```
Ready! Your webhook signing secret is whsec_aBcD1234…
```

Copy that into `.env.local` as `STRIPE_WEBHOOK_SECRET` and leave `stripe listen` running.

---

## 4. Start the dev server

In another terminal:

```bash
npm run dev
```

Should bind to `http://localhost:3000`. Visit `/checkout` to confirm V1 still loads. If env validation fails, the error message will list exactly which vars are missing.

---

## 5. End-to-end happy-path test

1. Open `http://localhost:3000/checkout?tier=RTR-HC-25`.
2. Fill in your real email (so you can verify the follow-up email lands), name, phone, a real US shipping address, and Stripe test card `4242 4242 4242 4242`, any future expiry, any CVC, any ZIP.
3. Submit. You should land on `/return` with the confirmation message.

In the `stripe listen` terminal:

```
✔ payment_intent.succeeded   evt_…
   → POST http://localhost:3000/api/stripe/webhook   [200]
```

In the `next dev` terminal: the sync log lines (contact upsert + tag apply, with HTTP statuses, no PII).

In Keap:

- **Contacts → search by email**: your buyer is present (just-created or updated).
- The contact carries the `RTR Pre-Order — Bundle + 25 HC` tag.
- **Automation history** on that automation shows the tag-applied trigger fired.
- Your inbox: the follow-up email arrives within Keap's normal timing.

That's FR-001 → FR-006 in one purchase.

---

## 6. Idempotency test (duplicate webhook delivery)

With a successful sync already done for some PaymentIntent, replay the webhook:

```bash
stripe events resend <evt_id>
```

In the next dev log: a fresh sync attempt runs. In Keap: no second tag application, no second email (Keap's tag-apply is idempotent — the second apply is a no-op that does not re-trigger the automation). In Stripe Dashboard: a second successful delivery shown.

This verifies FR-007.

---

## 7. Failure path test (via Stripe Dashboard)

Simulate a Keap failure without touching real Keap state:

1. In `.env.local`, change `KEAP_SERVICE_ACCOUNT_KEY` to something invalid (e.g. add a typo) and restart `next dev`.
2. Place a fresh test purchase (use a new buyer email so you're not racing the prior success).
3. The webhook will return 5xx. In the `stripe listen` terminal you'll see the failing delivery + Stripe's first retry queued.
4. Open the **Stripe Dashboard → Developers → Webhooks → [your local listener endpoint]** (or use `stripe events list` from the CLI). The failed delivery is logged with:
   - The full event payload.
   - Our 5xx response with the error message.
   - A history of automatic retries.
   - A **Resend** button.
5. Restore the correct `KEAP_SERVICE_ACCOUNT_KEY` and restart `next dev`.
6. Click **Resend** in Stripe Dashboard (or wait for Stripe's automatic retry).
7. The next delivery should succeed; the contact + tag now exists in Keap.

This verifies FR-008 (decoupled from buyer experience — the buyer still saw `/return`), FR-009 (durable failure record — Stripe stores it for 30+ days), FR-010 (automatic retry — Stripe's backoff kicked in), FR-011 (manual retry — Resend button), FR-012 (visibility — Recent deliveries view).

---

## 8. Pre-merge checklist

Before merging this feature to `master`:

- [ ] All 8 tags exist in Keap and their IDs are in `.env.local`.
- [ ] At least one Keap automation is wired to a tier tag for the launch follow-up email.
- [ ] Happy path completed for each of the five tiers (5 test purchases — one per tier).
- [ ] Happy path completed for each of the three add-ons (3 test purchases — one tier each, with the add-on).
- [ ] Idempotency test passes (`stripe events resend` → no duplicate side effects).
- [ ] Failure path test passes (corrupt key → 5xx → Stripe Dashboard shows it → Resend after restoring key → success).
- [ ] An existing-email test passes (re-purchase with an email already in Keap → existing contact updated, no duplicate).
- [ ] No PII appears in `next dev` logs at INFO level. Email is the only buyer field allowed in error logs; phone is masked, address hashed.
- [ ] `.env.example` updated with all new keys (no secret values).
- [ ] Stripe webhook endpoint configured in **production** Stripe Dashboard pointing to the deployed `/api/stripe/webhook` URL, with its own `whsec_…` secret added to Vercel env.

---

## Common issues

- **Webhook signature failures (`Webhook signature verification failed`)**: the body is being parsed before verification. Make sure the route uses `await req.text()` and the raw text is passed to `constructEvent` byte-for-byte.
- **`Invalid or missing environment variables` on dev server boot**: read the listed paths; populate the missing `.env.local` entries.
- **Keap 401 on every call**: the Service Account Key is wrong, revoked, or has an extra space. Regenerate in Keap admin → API.
- **Tag applied but no automation fires**: the Keap automation isn't published, or the trigger is on a different tag, or the contact already had the tag from a prior test. Check Keap automation history for the contact.
- **Buyer email casing mismatches in Keap**: we lowercase before sending. If older Keap contacts have mixed case, Keap's `duplicate_option=Email` still matches case-insensitively.
