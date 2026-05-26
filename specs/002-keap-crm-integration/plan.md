# Implementation Plan: Keap CRM Integration on Successful Purchase

**Branch**: `002-keap-crm-integration` | **Date**: 2026-05-26 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/002-keap-crm-integration/spec.md`

> **Revision 2026-05-26**: An earlier version of this plan added a Postgres database (`sync_outcomes` table) + an `/admin/sync-failures` page to satisfy "durable failure record", "manual retry", and "visibility" requirements. Derick correctly pushed back: Stripe's webhook dashboard already provides all three. This revision strips the database and admin surface in favor of using platform-native features.

## Summary

When a Stripe payment succeeds, push the buyer into Keap Classic via REST and tag them with the appropriate tier + add-on tag so Keap automations fire the right follow-up email.

**Trigger**: Stripe `payment_intent.succeeded` webhook — not the browser confirmation page — because the spec requires the sync to happen even if the buyer abandons their browser.

**Failure handling**: If the Keap call fails, the webhook returns `5xx`. Stripe automatically retries failed webhook deliveries with exponential backoff for ~3 days, and surfaces every failed delivery (with full payload + our error response + a Resend button) in **Dashboard → Webhooks → Recent deliveries**. That **is** our durable failure record, manual-retry surface, and visibility surface.

**Idempotency**: Inherent in the Keap APIs — `upsert contact ?duplicate_option=Email` is idempotent on email, and applying an existing tag to a contact is a documented no-op that does not re-trigger automations. So duplicate webhook deliveries produce zero observable side effects without any in-app state.

**Net result**: no database, no admin surface, no migrations. The feature is ~150 lines of code (a webhook route, a Keap client, a tiny orchestrator) plus tests.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js (Vercel Functions, Node 24 default).
**Primary Dependencies**:
- Existing: `next@16` (App Router), `react@19`, `stripe@^22`, `@stripe/react-stripe-js@^6`, `zod@^4`, Tailwind v4.
- **No new runtime dependencies.** Keap is called via `fetch`; no DB client; no admin auth library.
**Storage**: None. Stripe stores the durable event log; Vercel stores our application logs.
**Testing**: `vitest` (already a devDep). Unit tests for the SKU → tag mapping, the Stripe event parser, and the Keap sync orchestrator (mocked `fetch`). One integration test for the webhook route (signed fixture event, mocked Keap).
**Target Platform**: Vercel (Fluid Compute, Node.js runtime). Local dev via `next dev` + `stripe listen`.
**Project Type**: Single Next.js App Router project.
**Performance Goals**:
- Webhook handler responds within Stripe's 5-second timeout under normal conditions (typical end-to-end: contact upsert ~300ms + 1–2 tag applies ~200ms each = under 1 second total).
- No background work, no `after()` — the response is sent only after Keap calls complete, so the response code accurately reflects success/failure.
**Constraints**:
- Stripe webhook signature verification on the raw body (App Router specifics — `await req.text()`, not `req.json()`).
- Keap Classic REST rate limits — far above V1 launch volume, no client-side throttling needed.
- Service Account Key is a secret — env var only, never logged, never returned to client.
- PII (email, phone, address) is never logged at INFO level; redacted in error logs.
**Scale/Scope**: Hundreds to low-thousands of paid orders over the pre-order window; burstable around announcement (low-thousands per hour, not per second). Well within Vercel function defaults and Keap's published rate limits.

## Decisions confirmed

1. **Trigger**: Stripe `payment_intent.succeeded` webhook. See research R-01.
2. **Auth to Keap**: Service Account Key (Bearer token, provided by Derick). See research R-03.
3. **Tag IDs**: Configured in env vars, one per tier and per add-on. Validated at startup. See research R-04.
4. **Idempotency**: Inherent in Keap APIs (no app-side state needed). See research R-05.
5. **Retry + failure visibility**: Stripe's built-in retry + Stripe Dashboard. We return 5xx on Keap failure to opt in. See research R-06.
6. **Webhook signature verification**: Enforced via `STRIPE_WEBHOOK_SECRET`. Non-negotiable.

## Constitution Check

The repository's `.specify/memory/constitution.md` is the unfilled template — no concrete principles ratified. **Gate result: PASS by default**.

## Project Structure

### Documentation (this feature)

```text
specs/002-keap-crm-integration/
├── plan.md                        # This file
├── spec.md                        # Feature spec (unchanged from /speckit-specify)
├── research.md                    # Phase 0 — six decisions with rationale
├── data-model.md                  # Phase 1 — SKU→tag-ID env map (no DB tables)
├── quickstart.md                  # Phase 1 — local dev + end-to-end test walkthrough
├── contracts/
│   ├── stripe-webhook.md          # Inbound contract
│   └── keap-rest.md               # Outbound contract
└── checklists/
    └── requirements.md            # Passing from /speckit-specify
```

### Source Code (repository root)

```text
app/
├── api/
│   ├── catalog/                   # existing — V1
│   ├── checkout-session/          # existing — V1
│   └── stripe/
│       └── webhook/
│           └── route.ts           # NEW — POST /api/stripe/webhook
├── checkout/                      # existing — V1
└── return/                        # existing — V1

lib/
├── env.ts                         # EXTENDED — added Stripe webhook secret + Keap vars
├── stripe/                        # existing — V1 (payment-intent.ts extended for split first/last name)
├── keap/
│   ├── client.ts                  # NEW — fetch-based REST wrapper (upsertContactByEmail, applyTagToContact)
│   ├── tags.ts                    # NEW — SKU → tag-ID env map
│   └── types.ts                   # NEW — Keap request/response types + error class
├── webhook/
│   └── stripe-event-handler.ts    # NEW — pure function: Stripe event → typed SyncIntent
├── observability/
│   └── redact.ts                  # NEW — PII redaction helpers for error logs
├── selection.ts                   # existing — V1
├── types.ts                       # existing — V1
└── us-states.ts                   # existing — V1

tests/
├── unit/
│   ├── tags.test.ts               # SKU → tag-ID resolution + boot validation
│   ├── keap-sync.test.ts          # mocked fetch; verifies call order + idempotency-by-Keap-semantics
│   └── stripe-event-handler.test.ts  # pure parser tests
└── integration/
    └── webhook-route.test.ts      # signed fixture event → route handler
```

**Structure Decision**: Single-project Next.js App Router. New code lives in three thin libraries: `lib/keap/` (REST + tag map), `lib/webhook/` (pure event handler), `lib/observability/` (PII redaction). The webhook lives at `app/api/stripe/webhook/route.ts`. **No new top-level directories.**

## Complexity Tracking

No constitution gate violations. The plan was deliberately simplified after pushback — the previous DB + admin design is preserved in git history (this file's earlier revision) as a record of what was considered and rejected.

| Decision | Why Needed | Simpler Alternative Rejected Because |
|----------|------------|--------------------------------------|
| Return 5xx on Keap failure (not 200) | Lets Stripe retries + Dashboard be the durable record + retry surface | Returning 200 would hide failures from Stripe's surface and require us to build our own — which was the rejected DB design |
| Pure-function event parser split from route | Lets us unit-test parsing without HTTP | Inline is shorter; pure-function is testable |

## Phase 0 → Phase 1 outputs

- **research.md** — six decisions (trigger, signature verification, Keap endpoints, tag mapping, idempotency, retry + visibility).
- **data-model.md** — SKU → tag-ID env map only (no tables).
- **contracts/stripe-webhook.md** — inbound: events we listen to, payload shape we depend on, response codes (200/400/5xx).
- **contracts/keap-rest.md** — outbound: the two Keap endpoints we call, request/response shape, error taxonomy.
- **quickstart.md** — local dev walkthrough: env setup, `stripe listen`, test purchase, idempotency replay, failure path via Dashboard.

## Out of scope for V1

- Persisting orders to our own database (deferred V2 — independent of Keap).
- Refund handling (un-tagging on Stripe refund).
- Custom failure dashboard (Stripe Dashboard is the V1 surface).
- Background queues or `after()` post-response work — not needed at this scale.
- International Keap contacts (US-only matches V1 checkout).
