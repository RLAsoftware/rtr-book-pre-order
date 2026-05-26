# Phase 0 Research — Keap CRM Integration

**Feature**: 002-keap-crm-integration
**Date**: 2026-05-26

> **Revision 2026-05-26**: An earlier version of this document had ten decisions (R-01…R-10) and prescribed a Postgres database + an admin retry page. Derick pushed back: Stripe Dashboard + webhook retries already provide durability, visibility, and manual retry. This version drops the DB + admin design (R-05, R-07, R-08, R-09 collapsed) and uses platform-native features instead. Result: six decisions, far less code.

---

## R-01: Trigger source for Keap sync

**Decision**: Stripe webhook (`payment_intent.succeeded`) at `POST /api/stripe/webhook`.

**Rationale**:
- FR-001 requires sync even if the buyer abandons their browser before the return page renders. Browser-side calls cannot satisfy this.
- The V1 POC uses a deferred PaymentIntent flow, so `payment_intent.succeeded` is the canonical "paid" event for our checkout.
- Stripe retries failed webhook deliveries for up to 3 days with exponential backoff — a free durability layer.

**Alternatives rejected**:
- *Trigger from `/return` page fetch*: violates FR-001 and edge case #1 (browser abandoned).
- *Stripe `charge.succeeded`*: card-only; PaymentIntent is the right abstraction.

---

## R-02: Stripe webhook signature verification on Next.js App Router

**Decision**: Read the raw body via `await req.text()` in the route handler, then call `stripe.webhooks.constructEvent(rawBody, signatureHeader, env.STRIPE_WEBHOOK_SECRET)`. App Router does not auto-parse JSON before the handler — no special config needed (that's a Pages Router concern).

**Rationale**:
- `constructEvent` requires the byte-for-byte raw body. Parsing it first invalidates the HMAC.
- Without verification the endpoint becomes a forge-able tag-application API. Non-negotiable.

**Alternatives rejected**:
- *Skip signature verification "for V1"*: would let anyone fire automations at arbitrary Keap contacts. Hard no.
- *Use `req.json()`*: invalidates the signature.

---

## R-03: Keap Classic REST API surface

**Decision**: Two REST endpoints per successful purchase:
1. `POST /crm/rest/v1/contacts?duplicate_option=Email` — upsert contact by email. Returns the Keap contact ID.
2. `POST /crm/rest/v1/contacts/{contact_id}/tags` with body `{ "tagIds": [<id>] }` — applies a tag to the contact.

Auth: `Authorization: Bearer <SERVICE_ACCOUNT_KEY>` (PAT-style, server-to-server, no OAuth).

Base URL: `https://api.infusionsoft.com` (Keap Classic is on the Infusionsoft host).

**Rationale**:
- `duplicate_option=Email` is the documented dedup mechanism — satisfies FR-003 (no duplicate contacts) in one call.
- Applying tags via the dedicated `/tags` sub-resource is the documented path that triggers Keap automations on tag-applied. Setting a tag inside the contact upsert body does *not* reliably trigger automations.
- Service Account Keys are the supported PAT for REST on Keap Classic and match what Derick will provide.

**Alternatives rejected**:
- *XML-RPC (legacy Infusionsoft)*: deprecated; user has explicitly chosen REST.
- *Setting tag inside contact upsert body*: less reliable as an automation trigger.
- *Lookup contact by email first, then create-or-update*: two round trips instead of one, with no upside.

---

## R-04: Tag identification — names vs. IDs

**Decision**: Configure tag IDs (integers) in environment variables, one per tier and per add-on. Validated at startup; refuse to boot if any are missing.

Env var names mirror the SKU set: `KEAP_TAG_TIER_RTR_BUNDLE_1`, `KEAP_TAG_TIER_RTR_HC_10`, …, `KEAP_TAG_ADDON_RTR_ADDON_VIP101`. Full list in [data-model.md](data-model.md).

**Rationale**:
- Keap REST takes tag IDs, not names, when applying tags.
- Env vars are explicit and auditable; the marketing operator can rename a tag in Keap without breaking us.
- Startup validation (Zod in `lib/env.ts`) fails fast on misconfiguration — far better than a runtime sync failure during launch.

**Alternatives rejected**:
- *Look up tag IDs by name at startup and cache*: brittle (a typo silently breaks tagging); adds startup latency.
- *Hard-code tag IDs in source*: would require a code deploy to fix.

---

## R-05: Idempotency — handled by Keap, not by us

**Decision**: Rely on Keap's API semantics. No in-app idempotency layer.

Specifically:
- `upsertContactByEmail` with `?duplicate_option=Email` returns the existing contact (same ID) when the email already exists. Idempotent on email.
- `applyTagToContact` returns 200 when the tag is already on the contact, and Keap's documented behavior is to **not** re-trigger the tag-applied automation in that case.

**Therefore**: A duplicate Stripe webhook delivery (which can happen — Stripe retries, network blips, manual replays) for the same paid order produces zero observable side effects in Keap. No duplicate contact, no duplicate tag application, no duplicate follow-up email. FR-007 is satisfied without any application-side state.

**Rationale**:
- The previous version of this doc proposed a `sync_outcomes` table with `UNIQUE (payment_intent_id)` to enforce idempotency. But the Keap APIs themselves already make duplicate operations safe — adding an extra layer of guard inside our app was solving a problem that didn't exist.
- The V1 design is therefore stateless from our side: webhook → call Keap → done.

**Alternatives rejected**:
- *In-app idempotency table*: solves an already-solved problem; adds infrastructure (DB, migrations, ops) for zero observable benefit at V1 scale.
- *Stripe event-ID-based dedupe*: same — Keap already dedupes the effects.

---

## R-06: Failure handling — Stripe Dashboard is the operator surface

**Decision**: On any Keap failure during a webhook, return `5xx` from the webhook handler with a meaningful error message in the body. Stripe will:
1. **Automatically retry** the delivery with exponential backoff for up to ~3 days.
2. **Record the failure** in Dashboard → Webhooks → Recent deliveries, including the full payload, our response status, our response body, and a "Resend" button for manual retry.

This single mechanism covers four FRs at once:
- **FR-009** (durable failure record) — Stripe persists failed deliveries for 30+ days.
- **FR-010** (automatic retry of transient failures) — Stripe's retry queue is built for this.
- **FR-011** (manual retry path) — the Resend button.
- **FR-012** (visibility of unresolved failures) — Recent deliveries view, filterable by status.

What we add on our side:
- **Structured server logs** (Vercel) with the buyer email + tier + redacted error, so the operator can correlate a Stripe Dashboard failure to a specific buyer faster than reading Stripe's payload.
- **No in-app retry loop** — Stripe's retries are slower (minutes between attempts) but more durable. At V1 scale this is fine; transient Keap blips usually clear within Stripe's first retry window.

**Rationale**:
- The previous version of this doc proposed in-process retries with exponential backoff + a `sync_outcomes` row marking failures + a `/admin/sync-failures` page. All three are now provided by Stripe Dashboard without code.
- Returning 5xx (vs. 200) is what *opts in* to Stripe's surface. If we returned 200 on a Keap failure, Stripe would consider the delivery successful and we'd lose all of the above.

**Alternatives rejected**:
- *In-process retries with `after()`*: works, but the Stripe response code now hides the retry result. Worse, it means our webhook returns 200 on an eventual failure — losing Stripe's surface. Net negative.
- *Custom admin page + DB*: builds a worse version of Stripe Dashboard.
- *Email/Slack alert on failure*: can be layered on later if needed; not required when the operator can be paged out-of-band on launch day and the source-of-truth dashboard is already there.

---

## R-07: PII handling in logs

**Decision**: Email, phone, and address are never logged at INFO. In error logs, email is logged in full (it's the operator's join key against Stripe Dashboard); phone is masked to `***last-4`; the address is hashed (SHA-256 prefix). Stripe and Keap IDs are logged freely (not PII).

**Rationale**:
- FR-013 restricts PII transmission to Stripe and Keap. Logs are a third destination by default — we have to actively avoid leaking there.
- Operator practical need: identify the buyer behind a failed sync. Email is the minimum useful identifier.

---

## R-08: Test approach

**Decision**:
- **Unit tests (vitest)** — pure functions: `lib/keap/tags.ts`, `lib/keap/sync.ts` (mocked `fetch`), `lib/webhook/stripe-event-handler.ts`.
- **Integration test (vitest)** — POST a signed Stripe webhook fixture event to the route handler in-process, with `fetch` stubbed to return canned Keap responses. Verifies signature check, dispatches to sync, returns the right status code.
- **Manual end-to-end** — described in [quickstart.md](quickstart.md). Stripe test mode + Keap sandbox tags + `stripe listen`. Required before merging.
- **No live-Keap automated tests in CI** — recorded fixtures only.

**Rationale**:
- Mirrors V1 POC's pragmatic test approach. The financial flow + idempotency + Keap call ordering are the regression-prone areas — those get tests.
- Live Keap calls from CI would either need a sandbox tenant or risk polluting prod.
