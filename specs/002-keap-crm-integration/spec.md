# Feature Specification: Keap CRM Integration on Successful Purchase

**Feature Branch**: `002-keap-crm-integration`
**Created**: 2026-05-26
**Status**: Draft
**Input**: User description: "Keap CRM integration for successful purchases. On a successful Stripe purchase: (1) capture the customer details from the order, (2) push the contact to Infusionsoft/Keap, (3) apply a tag on the Keap contact that triggers a follow-up automation email. Tagging should distinguish customers by purchased tier (RTR-BUNDLE-1, RTR-HC-10, RTR-HC-25, RTR-HC-50, RTR-HC-100) and any add-on purchased (RTR-ADDON-AGENCY, RTR-ADDON-MASTERMIND, RTR-ADDON-VIP101) so different follow-up automations can be triggered per purchase profile."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Buyer is synced to Keap and receives a tier-specific follow-up email (Priority: P1)

A customer completes a successful purchase on the RTR pre-order checkout. Within a short window of the payment succeeding, their contact details are present in Keap, the contact carries a tag identifying the specific tier they purchased, and the tier-specific follow-up automation email is sent by Keap.

**Why this priority**: This is the entire reason the integration exists. Without it, the marketing team cannot run the launch's pre-order nurture sequence, and buyers who paid see no acknowledgement beyond Stripe's receipt — a gap that risks confusion, support tickets, and refund requests during a high-stakes launch window.

**Independent Test**: Place one real (Stripe test mode) purchase of a single tier. Then verify in Keap that (a) the contact exists, (b) the correct tier tag is applied, and (c) the linked Keap automation has fired (visible in Keap automation history) and the follow-up email is delivered to the buyer's inbox.

**Acceptance Scenarios**:

1. **Given** a buyer who is not yet in Keap, **When** their Stripe payment succeeds, **Then** a new Keap contact is created with their email, first/last name, phone, shipping address, and the appropriate tier tag, and the tier's follow-up automation fires.
2. **Given** a buyer whose email already exists as a Keap contact, **When** their Stripe payment succeeds, **Then** the existing contact is matched (no duplicate created), the new tier tag is applied, and the tier's follow-up automation fires.
3. **Given** a buyer who selected one of the optional add-ons in addition to a tier, **When** their payment succeeds, **Then** the contact carries both the tier tag and the add-on tag, and the corresponding add-on follow-up automation fires alongside the tier automation.

---

### User Story 2 - Failed Keap sync does not silently lose a paying customer (Priority: P1)

When a paid order cannot be synced to Keap (network error, Keap API outage, malformed contact, rate limit, authentication failure), the order itself remains valid and refundable, the buyer still sees the confirmation page, and the sync failure is captured durably enough that the build owner can identify which paid buyers were missed and re-sync them before launch ops begin.

**Why this priority**: Pre-order launch days are unforgiving. If Keap is briefly unavailable and a paying buyer is silently dropped from the nurture list, the team has no way to detect or recover that buyer. P1 because the integration must be resilient enough that a vendor outage never causes a paid customer to fall off the marketing list without notice.

**Independent Test**: Simulate a Keap failure (invalid credentials, or a forced 500 response). Place a successful Stripe test purchase. Verify that the buyer's payment still completes, the confirmation page renders, the failure is recorded in a place the build owner can review (log + alert/notification), and a manual or automated retry path exists to reconcile the missed buyer into Keap.

**Acceptance Scenarios**:

1. **Given** Keap is unreachable, **When** a buyer's payment succeeds, **Then** the buyer still sees the confirmation page and the payment is not refunded, and the sync failure is recorded with enough detail (buyer email, tier, add-on, timestamp, Stripe payment identifier) to retry the sync later.
2. **Given** a sync failure was recorded earlier, **When** the build owner triggers a retry, **Then** the buyer is pushed into Keap with the correct tier and add-on tags and the follow-up automation fires.
3. **Given** the same successful payment event is delivered to the system more than once (duplicate webhook), **When** sync runs, **Then** the buyer is not created or tagged twice in Keap.

---

### User Story 3 - Marketing can rely on stable, well-defined tags per purchase profile (Priority: P2)

The marketing operator in Keap can build a follow-up automation against a known, documented tag per tier and per add-on, with confidence that the tag names are stable, applied consistently, and never overlap or drift over time.

**Why this priority**: The technical sync can be built and demonstrated independently (P1 stories cover that). This story is the marketing-facing contract: tag names, semantics, and what each one promises about the buyer. Marketing automations are designed against this contract. If it is unclear or shifts after launch, automations break silently.

**Independent Test**: Without running any checkout, hand a Keap operator the tag list (five tier tags + three add-on tags) and confirm they can build one automation per tier and per add-on triggered on tag-applied. Then place a test purchase per tier and verify the right automation fires for each — and only that one fires per buyer for the tier dimension.

**Acceptance Scenarios**:

1. **Given** the published tag list, **When** a Keap operator searches for the configured tag names, **Then** all eight expected tags (five tier + three add-on) exist in Keap and have human-readable descriptions matching their SKU meaning.
2. **Given** a buyer purchases tier `RTR-HC-25` only, **When** sync completes, **Then** exactly one tier tag (the `RTR-HC-25` tag) is applied to that contact, and no other tier tag.

---

### Edge Cases

- A payment succeeds in Stripe but the buyer abandons the browser before the confirmation page loads — the sync must still happen (it cannot depend on the browser reaching the return page).
- A buyer is later refunded — the spec does not require automatic removal of tags or contacts (out of scope for V1), but the design must not make a refund reversal impossible later.
- A buyer's email address in Keap is associated with a different person than the buyer (shared inbox, family email) — the contact is matched by email, and the new tier tag is applied to that existing contact (documented limitation; not a blocker for launch).
- A buyer enters a shipping address with characters Keap may not accept (e.g., unusual diacritics, very long lines) — sync must not silently truncate without an audit trail.
- Multiple successful payments by the same buyer over time (e.g., a second pre-order on a different tier) — each purchase results in the additional tier tag being applied; the prior tag is not removed.
- A Stripe payment succeeds but the webhook delivery to our system is delayed by minutes — the follow-up email may be delayed but must still arrive; the system must not assume webhooks are real-time.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST detect every successful purchase originating from the RTR pre-order checkout and treat it as the single source of truth for triggering a Keap sync. The system MUST NOT depend on the buyer's browser reaching the confirmation page.
- **FR-002**: For each successful purchase, system MUST capture and forward to Keap, at minimum: email address, first name, last name, phone number, shipping address (street, city, state, postal code, country), purchased tier SKU, optional add-on SKU (if any), order total, currency, purchase timestamp, and a stable order/payment reference identifier.
- **FR-003**: System MUST create a new Keap contact when no Keap contact exists for the buyer's email, and MUST match against the existing Keap contact when one does — without creating duplicates.
- **FR-004**: System MUST apply exactly one tier tag per successful purchase, drawn from this fixed set: tags corresponding to `RTR-BUNDLE-1`, `RTR-HC-10`, `RTR-HC-25`, `RTR-HC-50`, `RTR-HC-100`.
- **FR-005**: System MUST apply zero or one add-on tag per successful purchase, drawn from this fixed set when an add-on was purchased: tags corresponding to `RTR-ADDON-AGENCY`, `RTR-ADDON-MASTERMIND`, `RTR-ADDON-VIP101`.
- **FR-006**: System MUST apply tags in a way that triggers Keap follow-up automations — i.e., the tag-applied event must be observable by Keap's automation engine.
- **FR-007**: System MUST be idempotent: receiving the same successful-purchase signal more than once MUST NOT create duplicate contacts and MUST NOT apply the same tag twice in a way that re-triggers the same follow-up automation for that buyer's purchase.
- **FR-008**: System MUST NOT cause a successful Stripe payment to be refunded, hidden, or fail confirmation in the user-facing flow when Keap sync fails. The buyer experience MUST be decoupled from Keap availability.
- **FR-009**: When a Keap sync fails for a paid order, system MUST durably record the failure with enough information (buyer email, tier SKU, add-on SKU, Stripe payment identifier, timestamp, failure reason) for the build owner to identify and remediate the missed contact.
- **FR-010**: System MUST automatically retry transient Keap sync failures (network errors, rate-limit responses, 5xx responses) a bounded number of times before marking the order as needing manual reconciliation.
- **FR-011**: System MUST provide a way for the build owner to manually trigger a re-sync of any failed order without placing a new payment.
- **FR-012**: System MUST surface unresolved sync failures to the build owner promptly enough that no paying buyer remains un-synced through launch day without the build owner being aware. (See SC-005 for the time bound.)
- **FR-013**: Buyer-facing personally identifiable information (email, phone, address) MUST only be transmitted to Keap and the existing Stripe integration; it MUST NOT be sent to any other third party as part of this feature.
- **FR-014**: Tag names and their meanings MUST be documented in a single, human-readable place that the marketing operator can reference when building Keap automations.

### Key Entities

- **Successful Purchase Event**: The trigger for sync. Represents a confirmed, paid Stripe payment for an RTR pre-order. Carries the buyer's contact details, the tier SKU, the optional add-on SKU, the order total, currency, timestamp, and a stable payment reference.
- **Keap Contact**: The buyer's record inside Keap, identified by email. Carries name, phone, shipping address, and accumulated tags from past purchases.
- **Tier Tag**: One of five Keap tags, each tied to one tier SKU. Applied exactly once per successful purchase.
- **Add-on Tag**: One of three Keap tags, each tied to one add-on SKU. Applied at most once per successful purchase.
- **Sync Outcome Record**: A durable record of every attempted Keap sync — what was attempted, whether it succeeded, what failed and why, and whether it has since been reconciled. The source of truth for "did this paying buyer make it onto the nurture list?"

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of buyers who complete a successful payment in launch testing appear as contacts in Keap within 5 minutes of payment success, under normal conditions.
- **SC-002**: 100% of synced buyers carry exactly the correct tier tag for their purchase, and the correct add-on tag if an add-on was purchased — verified across at least one test purchase per tier and per add-on.
- **SC-003**: 100% of tier tags successfully trigger their corresponding Keap follow-up automation, and the follow-up email is delivered to the buyer's inbox within Keap's normal automation timing.
- **SC-004**: When the Keap service is artificially made unavailable during a test purchase, 0% of those buyers see a failed or refunded checkout, and 100% of the failed syncs are recoverable via the documented retry path with full tier and add-on context intact.
- **SC-005**: At any point in the launch window, the build owner can identify all unreconciled Keap sync failures in under 5 minutes and resolve them before the same business day ends.
- **SC-006**: When a buyer's email already exists in Keap, the sync produces zero duplicate contacts for that email — verified by a test purchase using an email known to already be in Keap.
- **SC-007**: When the same successful-purchase signal is replayed (duplicate delivery), zero duplicate tags, zero duplicate contacts, and zero duplicate follow-up emails result for that purchase.

## Assumptions

- Keap (Infusionsoft) is the only CRM target for this feature; no parallel sync to a second CRM is needed.
- The eight required tags (five tier, three add-on) will be created in Keap by the marketing operator (or by the build owner with marketing's approval) before launch. This feature applies tags by name/ID; it does not create them.
- The marketing operator owns the design of each follow-up automation in Keap (subject lines, email copy, delays, sequence). This feature is responsible only for getting the right tag onto the right contact at the right moment.
- The buyer's email is the de-facto identity across Stripe and Keap. Two different humans sharing an inbox will appear as the same Keap contact (acceptable launch limitation).
- The existing custom Stripe checkout (V1 POC) is the only checkout that needs to feed Keap. Other potential checkout paths (Stripe Payment Links, manual orders) are out of scope for V1 of this integration.
- Refund handling (un-tagging or marking contacts on refund) is out of scope for V1. The system must not make it impossible to add later, but it does not have to do it now.
- Launch-day volume is expected to be at the scale of a typical Ryan Levesque pre-order launch, not a flash-sale spike. The design must handle bursts but does not need to be engineered for millions of concurrent events.
- The build owner has, or can be granted, Keap admin or API-level access sufficient to create tags, sync contacts, and inspect automation history.
- US-only buyers for the launch window are the default assumption (consistent with the V1 checkout's US shipping/state validation); international expansion is out of scope for this feature unless the checkout itself starts accepting international addresses.
