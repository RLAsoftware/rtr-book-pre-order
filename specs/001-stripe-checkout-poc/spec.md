# Feature Specification: Custom Stripe Checkout Page (V1 POC)

**Feature Branch**: `001-stripe-checkout-poc`
**Created**: 2026-05-25
**Status**: Draft — revised 2026-05-25 after Stripe research and product-list crystallization
**Input**: A V1 proof-of-concept custom checkout page for the RTR book launch funnel. Two-column layout (form left, order summary right) emulating `/Users/derickstrydom/Downloads/bdb285739377566366e484ea6654c11a.webp`. The right column contains (1) a mandatory tier selector across the five RTR launch bundle Products from the brief — `RTR-BUNDLE-1`, `RTR-HC-10`, `RTR-HC-25`, `RTR-HC-50`, `RTR-HC-100` — (2) a visual divider, and (3) a single-select (radio) optional add-on group with three secondary Products ("RTR Agency", "Ryan Mastermind", "Ryan 101 VIP") plus an explicit "No add-on" option. All product catalog (tiers + add-ons) lives in Derick's Stripe Dashboard and is fetched at runtime; no prices, SKUs, or product IDs are hardcoded in source. Payments via Stripe with card, Apple Pay, and Google Pay. Brand tokens at `branding/brand-tokens.md`. **V1 success bar:** real Stripe test-mode $1 purchases work end-to-end with correct line-item logic, verified in the Stripe Dashboard. Keap CRM sync, custom email receipts, and a server-side order database are explicitly **deferred to a V2 POC** — for V1 the Stripe Dashboard is the authoritative order record.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — $1 test purchase, end-to-end (Priority: P1)

A tester (Derick or a teammate) opens the checkout page, sees the five tier options and the optional add-on radio group, picks one tier and either an add-on or "No add-on", fills the contact + shipping form, pays with a Stripe test card, and reaches a confirmation state. The successful charge appears in the Stripe Dashboard with the correct line items and amount.

**Why this priority**: This is the entire V1 success bar. If a $1 test purchase doesn't complete with the correct line items in Stripe, the POC has failed.

**Independent Test**: In Stripe test mode, with the catalog configured at $1 unit prices, complete a purchase using card `4242 4242 4242 4242`. Verify in the Stripe Dashboard: charge amount = $1 (tier only) or $2 (tier + add-on); line items reference exactly the selected Price IDs; customer email, phone, and shipping address are captured.

**Acceptance Scenarios**:

1. **Given** all 5 tiers and 3 add-ons are configured in Stripe at $1, **When** the tester selects `RTR-HC-25` plus `Ryan Mastermind` and pays, **Then** Stripe Dashboard shows one successful $2 charge with two line items referencing those Price IDs.
2. **Given** the tester selects any tier and "No add-on", **When** they pay, **Then** Stripe Dashboard shows one successful $1 charge with exactly one line item (the tier).
3. **Given** the tester submits a declined card, **When** Stripe returns the decline, **Then** the Payment Element shows the decline inline, no charge appears in Stripe, the form remains populated, and the Pay button re-enables.
4. **Given** the tester rapidly clicks Pay multiple times, **When** the requests resolve, **Then** at most one charge appears in Stripe.

---

### User Story 2 — Select mandatory bundle tier (Priority: P1)

The buyer sees all five RTR launch bundle tiers in the right column and selects one. The tier may be pre-selected from a URL parameter passed by the sales page.

**Why this priority**: No tier = no checkout. Bundled into P1 with Story 1.

**Independent Test**: Load with `?tier=RTR-HC-50` → +50 tier is pre-selected. Load with no parameter → default (`RTR-BUNDLE-1`) is pre-selected. Switch tier → total updates.

**Acceptance Scenarios**:

1. **Given** all 5 tier Products are active in Stripe, **When** the page loads with `?tier=RTR-HC-50`, **Then** that tier is selected and its price is reflected in the total.
2. **Given** no URL parameter, **When** the page loads, **Then** `RTR-BUNDLE-1` is selected by default.
3. **Given** the buyer switches tier, **When** the selection commits, **Then** the displayed total updates to reflect the new tier's price.
4. **Given** the URL parameter is unknown (e.g., `?tier=NOPE`), **When** the page loads, **Then** the default tier is selected and the invalid value is ignored.

---

### User Story 3 — Add an optional secondary product (Priority: P2)

Below a visual divider in the right column, the buyer sees the three optional add-ons as a radio group with an explicit "No add-on" option (default-selected). They choose at most one. The total updates live.

**Why this priority**: An add-on is a revenue lever, but checkout still works without one. Independently testable after Story 1 lands.

**Independent Test**: With "No add-on" selected, total = tier price. Switch to "Ryan Mastermind" → total = tier + Mastermind. Switch back → total returns to tier only.

**Acceptance Scenarios**:

1. **Given** all 3 add-on Products are active in Stripe, **When** the page loads, **Then** the right column shows under the divider, in this order: "No add-on" (selected), "RTR Agency", "Ryan Mastermind", "Ryan 101 VIP".
2. **Given** the buyer selects an add-on, **When** the radio commits, **Then** the displayed total equals tier price + add-on price.
3. **Given** the buyer switches back to "No add-on", **When** the radio commits, **Then** the total equals tier price only and no add-on line item is included in the Stripe transaction.
4. **Given** zero add-on Products are active in Stripe, **When** the page loads, **Then** the entire optional section (divider + heading + radios) is hidden gracefully.

---

### User Story 4 — Pay with a digital wallet (Apple Pay / Google Pay) (Priority: P2)

The buyer chooses Apple Pay or Google Pay (where the browser supports it) instead of typing a card number.

**Why this priority**: Conversion lever. Card payment alone meets the V1 bar; wallets are tested independently once Payment Element is wired up.

**Independent Test**: On Safari with Apple Pay configured, or Chrome with Google Pay, complete a $1 purchase via the wallet.

**Acceptance Scenarios**:

1. **Given** Apple Pay domain verification is complete and the buyer is on Safari with Apple Pay, **When** the Payment Element renders, **Then** the Apple Pay button is visible.
2. **Given** the buyer authorizes via wallet, **When** payment succeeds, **Then** the confirmation state matches the card flow.
3. **Given** wallets are unavailable on the device, **When** the Payment Element renders, **Then** wallet options are gracefully hidden and the card path still works.

---

### Edge Cases

- **Inactive Stripe Product**: A tier or add-on Product is marked inactive in Stripe. The page MUST omit it from the UI — no broken option.
- **Stale page**: The buyer keeps the page open for an extended period before submitting. The backend MUST resolve current Stripe Prices at submission time so the charged amount cannot diverge from the current Stripe catalog.
- **Double-click Pay**: Exactly one Stripe transaction is created.
- **Browser closes during payment**: V1 source of truth is the Stripe Dashboard, so the order is still recorded there. (V2 will add webhook + persistence.)
- **Invalid URL tier param**: Default tier is selected; invalid value is ignored.
- **Add-on catalog empty**: Optional section is hidden entirely.
- **Wallet unavailable on device**: Wallet button hidden; card path still works.

## Requirements *(mandatory)*

### Functional Requirements

#### Layout & Structure

- **FR-001**: The page MUST present a two-column desktop layout (form left, order summary right) and collapse to a single column on mobile.
- **FR-002**: The page MUST display the title "Checkout".
- **FR-003**: The left column MUST present sections in this top-to-bottom order: Contact Information, Shipping Address, Payment Method.
- **FR-004**: The left column MUST NOT include a shipping carrier / delivery selector.
- **FR-005**: The right column MUST present, in this order: (a) mandatory tier selector, (b) visual divider, (c) optional add-on radio group (when the add-on catalog is non-empty), (d) subtotal / tax / total, (e) Pay button.

#### Contact Information

- **FR-006**: The Contact Information section MUST collect Full Name, Email, and Phone — all required.
- **FR-007**: The system MUST validate email format and non-empty phone before allowing submission.

#### Shipping Address

- **FR-008**: The Shipping Address section MUST collect Street Address, City, State (US dropdown), ZIP, and Country — all required. (US-only POC; see Assumptions.)

#### Product Catalog & Right Column

- **FR-009**: The catalog of mandatory tiers and optional add-ons MUST be the active Products and their default Prices in Derick's Stripe Dashboard. No product name, SKU, price, or product ID may be hardcoded in source.
- **FR-010**: The mandatory tier selector MUST present each active tier Product (target set: `RTR-BUNDLE-1`, `RTR-HC-10`, `RTR-HC-25`, `RTR-HC-50`, `RTR-HC-100`) as a radio card showing product name and price.
- **FR-011**: The tier MAY be pre-selected by a URL query parameter (`?tier=<SKU>`). If absent or invalid, the default selected tier is `RTR-BUNDLE-1`.
- **FR-012**: Exactly one tier MUST be selected before payment can proceed.
- **FR-013**: The optional add-on group MUST be presented as a radio group when the add-on catalog is non-empty: a "No add-on" opt-out option, then each active add-on Product showing name and price. Target add-ons: "RTR Agency", "Ryan Mastermind", "Ryan 101 VIP". **The first active add-on (sorted by Stripe creation order) MUST be selected by default** (soft opt-in upsell per build owner direction); the buyer must explicitly click "No add-on" to opt out.
- **FR-014**: When zero add-on Products are active in Stripe, the entire optional section (including the divider) MUST be hidden.
- **FR-015**: The order summary MUST display subtotal, a $0.00 tax line (placeholder — see Assumptions), and grand total. The total MUST update live whenever tier or add-on selection changes.

#### Payment

- **FR-016**: The Payment Method section MUST render the Stripe Payment Element, surfacing card, Apple Pay, and Google Pay plus any other methods Stripe auto-enables by browser/region.
- **FR-017**: At payment submission the backend MUST create a Stripe transaction whose amount derives from the selected Stripe Price IDs server-side — NOT from amounts supplied by the client — to prevent tampering.
- **FR-018**: The Stripe transaction MUST carry both selected line items (tier + add-on, when an add-on is chosen) so the order can be reconstructed from the Stripe Dashboard alone.
- **FR-019**: Payment MUST be captured immediately (no deferred capture; hold-until-launch is a manual fulfillment process).
- **FR-020**: The Pay button MUST be disabled while a payment is in flight and re-enable only on failure (success transitions to confirmation).
- **FR-021**: V1 MUST use Stripe test-mode keys exclusively.

#### Post-Payment

- **FR-022**: On success the buyer MUST see a confirmation state displaying: Stripe-issued order/charge reference, buyer email, tier purchased, add-on purchased (if any), and total charged.
- **FR-023**: V1 MUST NOT require application-side order persistence. The Stripe Dashboard is the authoritative V1 record. (V2 will add a webhook handler and database alongside Keap.)

### Key Entities

- **Tier Product** (Stripe, external): One of five active Products in Derick's Stripe Dashboard representing an RTR launch bundle tier (`RTR-BUNDLE-1` through `RTR-HC-100`). Each carries a default Price and (recommended) a `sku` metadata field matching the SKUs in CLAUDE.md.
- **Add-on Product** (Stripe, external): One of three active Products in Derick's Stripe Dashboard: "RTR Agency", "Ryan Mastermind", "Ryan 101 VIP". Each carries a default Price.
- **Buyer Selection** (in-memory only for V1): The tier and add-on (or "None") the buyer chose. Combined into the Stripe transaction at submission. Not persisted application-side.
- **Stripe Transaction** (external): The authoritative record of the charge in Stripe — line items, customer details, amount, status — accessible via Stripe Dashboard for daily fulfillment workflow.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A tester completes a $1 (tier only) or $2 (tier + add-on) Stripe test-mode purchase end-to-end and reaches the confirmation state on desktop in under 90 seconds.
- **SC-002**: A tester completes the same purchase via Apple Pay (Safari + Apple Pay set up) and via Google Pay (Chrome).
- **SC-003**: Each of the 5 tier Products and 3 add-on Products is individually selectable; every (tier, add-on-or-none) combination charges exactly the expected sum of the selected Stripe Prices — verified across at least 8 test runs covering edge combinations.
- **SC-004**: Toggling between any add-on and "No add-on" updates the displayed total in both directions; the charged amount matches the displayed amount in 100% of test runs.
- **SC-005**: Every successful test charge is visible in Stripe Dashboard with: correct line items referencing the selected Price IDs, captured email/phone/shipping address, and the expected total.
- **SC-006**: The page's structural layout matches the reference image (two columns desktop, sections in the specified order, no shipping selector). Visual brand polish per `branding/brand-tokens.md` applied where trivial; deeper visual refinement is not required for V1 sign-off.
- **SC-007**: Across 20 manual test runs combining valid cards, declined cards, validation errors, and rapid double-clicks, zero unintended charges occur.

## Assumptions

- **Stripe is the source of truth for products and prices.** Derick will create the 5 tier Products and 3 add-on Products in his Stripe Dashboard, each with a $1 default Price for V1 testing. Names, SKUs (in product metadata), and prices are managed in Stripe — not in source. The page reads the catalog via the Stripe API at runtime; caching is an implementation choice.
- **Tier identification**: Each tier Product carries a metadata field (recommended key: `sku`) matching one of the five SKUs in CLAUDE.md (`RTR-BUNDLE-1`, `RTR-HC-10`, `RTR-HC-25`, `RTR-HC-50`, `RTR-HC-100`) so the URL pre-select and downstream reporting work without name-matching fragility.
- **Geography**: US-only for V1. State field is a US-states dropdown. International handling deferred.
- **Tax**: $0.00 placeholder line for V1. Real tax calculation deferred.
- **Add-on UX = single-select radio with explicit "No add-on" default**: This guarantees one and only one option is always selected, removes the "how do I deselect a radio" UX problem, and maps cleanly to "include this Price ID or don't" at submission. (Alternative: 3 radios with all initially unselected — say the word and I'll switch.)
- **Tier UX = radio cards, all 5 visible**: Best for side-by-side comparison; small risk of right-column getting tall on smaller breakpoints. Acceptable for V1. (Alternative: dropdown — say the word and I'll switch.)
- **Pre-order capture timing**: Immediate capture. Manual fulfillment process enforces "do not ship early".
- **Order persistence**: Deferred to V2 alongside Keap. V1 has no DB and no webhook handler. (Rationale: V1 success bar is "test purchases work"; the Stripe Dashboard already records everything needed for daily manual fulfillment. Building a DB + webhook now would be V2 scope landing in V1.)
- **Email receipts**: Stripe's default test-mode receipt is sufficient for V1.
- **Apple Pay domain verification**: Derick will complete domain verification in Stripe before wallet testing.
- **Hosting**: A dedicated subdomain (e.g., `checkout.ryanlevesque.net`) served over HTTPS. Specific host belongs in the implementation plan.
- **Branding**: Tokens at `branding/brand-tokens.md` applied where trivial. Type scale, logo files, etc. are still open items in that doc and do not block V1.
- **Recommended implementation pattern**: Current Stripe documentation (verified via `docs.stripe.com` 2026-05-25) recommends the **Checkout Sessions API combined with Stripe Elements' Payment Element** for custom checkouts. It accepts Stripe Price IDs as `line_items`, supports `optional_items` natively, auto-surfaces wallets when configured, and reduces custom amount-calculation code. The implementation plan should default to this pattern unless a reason to deviate emerges. (The older PaymentIntent + Card Element pattern is no longer the recommended default for custom integrations.)

## Out of Scope (V1 POC)

- Keap CRM sync — deferred to V2.
- Server-side order persistence and webhook handler — deferred to V2 (required for Keap).
- Custom email receipts beyond Stripe default — deferred to V2.
- Shipping carrier integration / delivery selection.
- Multi-destination shipping, 100+ bulk inquiry flow.
- Internationalization (currency, language, VAT).
- User accounts, login, saved cards.
- Admin dashboard or order management UI.
- Refund / cancellation UI for the buyer.
- Production payment processing.

## Dependencies

- **Stripe Dashboard catalog** (Derick to create before V1 testing):
  - 5 tier Products with default Prices set to $1 USD:
    - `RTR-BUNDLE-1` — Launch bundle only
    - `RTR-HC-10` — Launch bundle + 10 hardbacks
    - `RTR-HC-25` — Launch bundle + 25 hardbacks
    - `RTR-HC-50` — Launch bundle + 50 hardbacks
    - `RTR-HC-100` — Launch bundle + 100 hardbacks
  - 3 add-on Products with default Prices set to $1 USD:
    - RTR Agency
    - Ryan Mastermind
    - Ryan 101 VIP
  - Recommended: each tier Product carries metadata `sku` matching its identifier above, for URL pre-select and reporting.
- Apple Pay domain verification completed in Stripe before wallet testing.
- HTTPS hosting target (Apple Pay requirement).
- Reference image: `/Users/derickstrydom/Downloads/bdb285739377566366e484ea6654c11a.webp`.
- Brand tokens: [`branding/brand-tokens.md`](../../branding/brand-tokens.md).
