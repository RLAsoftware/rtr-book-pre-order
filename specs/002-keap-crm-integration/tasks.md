---
description: "Task list for 002-keap-crm-integration"
---

# Tasks: Keap CRM Integration on Successful Purchase

**Input**: Design documents from `/specs/002-keap-crm-integration/`
**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

> **Revision 2026-05-26**: Dropped from 36 tasks to 18 after removing the database + admin page in favor of using Stripe Dashboard for failure visibility + retries. See [plan.md](plan.md) revision note.

**Tests**: Included. The integration touches money + idempotency + a third-party CRM, areas where regression tests pay back quickly.

**Organization**: One phase per user story (US1 P1, US2 P1, US3 P2), preceded by Setup + Foundational and followed by Polish.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: `[US1]`, `[US2]`, `[US3]` — required inside a user story phase
- Every task lists the exact file path it touches

---

## Phase 1: Setup

- [X] T001 Extend `.env.example` with all new keys (`STRIPE_WEBHOOK_SECRET`, `KEAP_BASE_URL`, `KEAP_SERVICE_ACCOUNT_KEY`, the eight `KEAP_TAG_*` IDs) per [data-model.md](data-model.md)
- [X] T002 Extend `lib/stripe/payment-intent.ts` — add a `splitFullName` helper + write `buyer_first_name` and `buyer_last_name` to PaymentIntent metadata. The webhook depends on the split fields per [contracts/stripe-webhook.md](contracts/stripe-webhook.md)

---

## Phase 2: Foundational

**⚠️ Foundational**: All user-story work depends on these.

- [X] T003 Extend `lib/env.ts` Zod schema to require + parse all new env vars from T001; tag IDs are positive integers (coerced from string); the process MUST fail boot on any missing/malformed var
- [X] T004 [P] Create `lib/keap/types.ts` — TypeScript types for the Keap upsert + apply-tag request/response + `KeapApiError` class per [contracts/keap-rest.md](contracts/keap-rest.md)
- [X] T005 [P] Create `lib/keap/tags.ts` — typed `SKU → tagId` lookup built from the eight env vars; exports `tierTagId(sku)` and `addonTagId(sku)` (the latter returns `null` for missing/unknown)
- [X] T006 [P] Create `lib/observability/redact.ts` — PII redaction helpers (`maskPhone`, `hashAddress`, `redactErrorForLog`) for error log sites
- [X] T007 Create `lib/keap/client.ts` — fetch-based wrapper exposing `upsertContactByEmail` and `applyTagToContact` per [contracts/keap-rest.md](contracts/keap-rest.md), with the error taxonomy (transient vs. non-transient classifier)

**Checkpoint**: Foundation ready.

---

## Phase 3: User Story 1 — Buyer is synced to Keap and receives a tier-specific follow-up email (Priority: P1) 🎯 MVP

**Goal**: A successful Stripe payment results in the buyer's Keap contact existing with the correct tier tag (and add-on tag if any), and the linked Keap automation fires.

**Independent Test**: One Stripe-test-mode purchase. Verify the contact + tag in Keap and that the follow-up email lands. (Per [spec.md](spec.md) US1.)

### Tests for User Story 1

- [X] T008 [P] [US1] Unit test `tests/unit/tags.test.ts` — verifies SKU → tag-ID lookups for all five tiers and three add-ons; verifies a malformed env aborts boot
- [X] T009 [P] [US1] Unit test `tests/unit/keap-sync.test.ts` — mocks `fetch`, asserts happy-path call order (upsertContact → applyTag tier → applyTag addon when addon present; addon call skipped when null/"none"); asserts the returned `contactId` is the one from upsertContact
- [X] T010 [P] [US1] Unit test `tests/unit/stripe-event-handler.test.ts` — verifies the pure function parses a fixture `payment_intent.succeeded` event correctly, rejects payloads missing required metadata, lowercases the buyer email, and translates `addon_sku: "none"` to `null`

### Implementation for User Story 1

- [X] T011 [US1] Create `lib/webhook/stripe-event-handler.ts` — pure function `eventToSyncIntent(event)` with Zod validation; returns a typed `SyncIntent` or throws a typed `EventParseError`
- [X] T012 [US1] Create `lib/keap/sync.ts` — orchestrator `runSync(intent)`: calls `upsertContactByEmail` → `applyTagToContact` (tier) → `applyTagToContact` (addon when present); returns `{ contactId }` on success or throws (caller decides how to surface)
- [X] T013 [US1] Create `app/api/stripe/webhook/route.ts` — reads raw body via `req.text()`, verifies signature, routes `payment_intent.succeeded` through `eventToSyncIntent` + `runSync`, returns 200/400/5xx per [contracts/stripe-webhook.md](contracts/stripe-webhook.md) response-code matrix; uses `redactErrorForLog` for all error logs
- [X] T014 [US1] Integration test `tests/integration/webhook-route.test.ts` — POSTs a signed fixture event to the route handler in-process with `fetch` stubbed to return canned Keap responses; asserts 200 on happy path; asserts 5xx on Keap failure; asserts 400 on bad signature; asserts a second POST of the same event still calls Keap (we rely on Keap's idempotency, not our own)
- [~] T015 [US1] **Partially done — one tier+addon verified in production 2026-05-26.** Manual end-to-end per [quickstart.md](quickstart.md) §5: place one Stripe-test-mode purchase per tier (5 total), plus one with each add-on (3 total). Verified: `tech+bookpre2@rlassociatesllc.com` (tier `RTR-BUNDLE-1` + add-on `RTR-ADDON-AGENCY`) → Keap contact `2071207` with tag `38239` applied, `CA` correctly resolved to `California`. Full 8-purchase rehearsal still pending — blocked on the 8 distinct Keap tags being created (currently all 8 `KEAP_TAG_*` env vars point at placeholder `38239`).

**Checkpoint**: US1 fully functional.

---

## Phase 4: User Story 2 — Failed Keap sync does not silently lose a paying customer (Priority: P1)

**Goal**: Keap failures during sync surface in Stripe Dashboard (durable record + retry surface + visibility). The buyer's checkout completes regardless of Keap state.

**Independent Test**: With Keap broken (invalid service key), place a purchase. Verify the buyer still completes checkout; verify the failed delivery appears in Stripe Dashboard with the error response; verify the Resend button restores the contact + tag in Keap after credentials are fixed.

### Implementation for User Story 2

- [X] T016 [US2] Confirm via code review of `app/api/stripe/webhook/route.ts` (T013) that Keap failures return 5xx with a meaningful error in the response body, and that the response code matches what Stripe Dashboard surfaces; no extra implementation work beyond T013. **Confirmed**: route returns 500 for transient KeapApiError and 502 for non-transient; integration test `tests/integration/webhook-route.test.ts` asserts both paths.
- [ ] T017 [US2] Manual end-to-end per [quickstart.md](quickstart.md) §6–§7: (a) replay a successful delivery via `stripe events resend <evt_id>`, confirm no duplicate side effects in Keap; (b) corrupt `KEAP_SERVICE_ACCOUNT_KEY`, place a purchase, confirm the buyer still sees `/return`, confirm Stripe Dashboard shows the failed delivery with our 5xx error in the response body, restore the key, click Resend in Stripe Dashboard, confirm the next delivery succeeds and the buyer is in Keap with the right tag

**Checkpoint**: US2 verified.

---

## Phase 5: User Story 3 — Marketing can rely on stable, well-defined tags per purchase profile (Priority: P2)

**Goal**: The Keap operator has a documented source of truth for the eight tags + their SKU meanings, and the application refuses to run with any tag misconfigured.

**Independent Test**: Hand the operator the tag list document. Confirm they can find all eight tags in Keap, understand the SKU each maps to, and build one automation per tag. Confirm the application refuses to boot if any `KEAP_TAG_*` env var is missing or non-numeric.

### Implementation for User Story 3

- [X] T018 [US3] Create `branding/keap-tags.md` — one-pager listing the eight tags (suggested Keap display name, SKU mapping, env-var name, one-line description of what triggering the tag means for the follow-up sequence). Update `CLAUDE.md` "Keap integration notes" section to link to this doc. **Done**: file follows WGS / "6th Division" convention with CID `13703`.
- [ ] T019 [US3] Manual handover test per [spec.md](spec.md) US3 independent test: walk a Keap operator (or stand-in) through `branding/keap-tags.md`, confirm they can locate all 8 tags by name in Keap, confirm a stub Keap automation per tag fires during a real test purchase per tier and per add-on

**Checkpoint**: US3 complete.

---

## Phase 6: Polish

- [X] T020 [P] Update `CLAUDE.md`: remove the open question about Keap edition/API (resolved by spec 002); add a one-paragraph "Keap integration notes" pointer to `branding/keap-tags.md` and `specs/002-keap-crm-integration/`; remove the stale "Tech stack — NOT YET DECIDED" preamble. **Done**: CLAUDE.md rewritten 2026-05-26.
- [ ] T021 Pre-merge end-to-end rehearsal per [quickstart.md](quickstart.md) §8 checklist — run every item from the checklist; sign off before merging

---

## Dependencies

```text
Phase 1 Setup
   ↓
Phase 2 Foundational
   ↓
Phase 3 US1 (MVP)  ──────────► Phase 6 Polish
   ↓                                  ↑
Phase 4 US2 (verifies T013)          │
   ↓                                  │
Phase 5 US3 ──────────────────────────┘
```

**Notable within-phase dependencies**:
- T007 depends on T004 (uses types) and T006 (uses redaction).
- T012 depends on T005 (tag IDs), T007 (Keap client).
- T013 depends on T011, T012.
- T014 depends on T013.
- T015 depends on T014 + operator-side tag creation in Keap.

## Parallel execution opportunities

**Phase 2**: T004, T005, T006 in parallel after T003.
**Phase 3**: All three test files T008–T010 in parallel before implementation; T011 can also start in parallel with the tests.
**Phase 6**: T020 in parallel with anything in Phases 3–5.

## Suggested MVP scope

Stop after T015 for MVP. That delivers User Story 1 — a paying buyer is in Keap with the right tag, the follow-up email goes out. Phases 4 (US2 — failure verification) and 5 (US3 — operator contract) are strongly recommended **before launch day** but are not strictly required for the literal "tag the customer and apply a follow-up tag" ask.

## Task count summary

| Phase                              | Tasks | Parallel-marked |
|------------------------------------|-------|-----------------|
| Phase 1 — Setup                    | 2     | 0               |
| Phase 2 — Foundational             | 5     | 3               |
| Phase 3 — US1 (MVP, P1)            | 8     | 3               |
| Phase 4 — US2 (P1)                 | 2     | 0               |
| Phase 5 — US3 (P2)                 | 2     | 0               |
| Phase 6 — Polish                   | 2     | 1               |
| **Total**                          | **19**| **7**           |

## Independent test criteria per story

- **US1**: Place one Stripe-test purchase per tier; verify each lands in Keap with the right tier tag and the linked automation fires.
- **US2**: Force Keap to fail; confirm the buyer still completes checkout, the failed delivery surfaces in Stripe Dashboard with our 5xx error, and clicking Resend after restoring the key brings the buyer into Keap correctly.
- **US3**: Hand operator `branding/keap-tags.md`; confirm they can locate all 8 tags and build automations.
