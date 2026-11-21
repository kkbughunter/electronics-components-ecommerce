# Delivery, Checkout Fee, and Product Pricing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add configurable India-only state/weight delivery charges, optional checkout fee collection, dedicated product pages with profit guidance, and complete price histories.

**Architecture:** Persist delivery slabs and price events as normalized JPA entities. Company settings own the common payment-fee policy; authoritative quote/checkout services consume both policies. React setup and dedicated product pages expose the configuration and calculator.

**Tech Stack:** Spring Boot, JPA, JUnit/Mockito, React/Vite, Node tests

**Spec:** `docs/superpowers/specs/2026-11-21-delivery-product-pricing-design.md`

## Global Constraints

- India-only delivery, state codes from `States.ALL`.
- Slabs are 0.5 kg increments through 3.0 kg.
- Default payment-fee percentage is 2.00 and profitability always accounts for it.
- INR calculations use two-decimal HALF_UP rounding.
- Existing pending checkout snapshots do not change.

## Review Focus

- Missing/unknown destination state rejects checkout instead of silently selecting a price.
- Exactly-on-boundary weights use that slab; fractional weights round upward.
- Above-3 kg orders reject with a clear message.
- Disabled customer fee is absent from display and zero in authoritative checkout.
- Unchanged prices do not create duplicate history rows.

---

### Task 1: Delivery policy and setup API

**Files:** Create delivery slab entity/repository/service/tests; modify company controller and order preparation.

- [ ] Write failing tests for state lookup, upward slab rounding, invalid states, and weights over 3 kg.
- [ ] Run focused tests and confirm expected failures.
- [ ] Implement persisted slab validation, defaults, superadmin endpoints, and authoritative order integration.
- [ ] Run focused and backend suites.

### Task 2: Common payment collection fee

**Files:** Modify company entity/service, gateway settings service, checkout quote/session usage, and related tests.

- [ ] Write failing tests for enabled/disabled fee, configurable percentage, and gateway-independent options.
- [ ] Confirm failures, implement minimal policy, then verify focused tests.
- [ ] Preserve settlement fee fields and checkout snapshots; run backend suite.

### Task 3: Price histories

**Files:** Create selling/vendor price history entities and repositories; modify product and purchasing services; add tests and read endpoints.

- [ ] Write failing tests proving changed prices append old/new/actor/timestamp and unchanged prices do not.
- [ ] Implement history writes in the same transaction as each price update.
- [ ] Run focused and backend suites.

### Task 4: Setup and checkout UI

**Files:** Modify company setup, cart view/hooks, backoffice API, styles, and browser/unit tests.

- [ ] Write failing UI/helper tests for delivery matrix normalization and hidden disabled fee.
- [ ] Implement fee controls and the state-by-six-slab delivery editor on Setup.
- [ ] Update checkout fee labeling/visibility and run frontend tests/build.

### Task 5: Dedicated product pages and profit calculator

**Files:** Create standalone add/edit views and calculator helper/component; modify routes, table navigation, dashboard hooks, and tests.

- [ ] Write failing calculator tests for cost baseline, 2% configured fee, disabled-collection profitability, and rounding.
- [ ] Implement reusable calculator and dedicated `/products/new` and `/products/:id/edit` pages.
- [ ] Keep public product details separate, verify create/update flows, run frontend suite/build.

### Task 6: Final verification

- [ ] Run complete backend tests, frontend tests, production build, and inspect the diff for schema/API compatibility.
