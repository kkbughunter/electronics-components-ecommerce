# Checkout Gateway Fee Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preview, charge, and persist Cashfree 1.95% or Razorpay 2.00% customer payment fees.

**Architecture:** Add authoritative fee policy and quote APIs to the backend, snapshot the calculated fee on checkout, then drive the cart summary and checkout availability from that quote.

**Tech Stack:** Spring Boot/JPA/JUnit, React, Node tests

**Spec:** `docs/superpowers/specs/2026-11-20-checkout-gateway-fee-design.md`

## Global Constraints

- Cashfree percentage is 1.95 and Razorpay percentage is 2.00.
- Money rounds to two decimals with HALF_UP.
- Never trust a frontend-calculated payment amount.

## Review Focus

- Empty selection cannot produce or submit a quote.
- A changed gateway changes both label and total.
- Selected-item quotes exclude unselected cart rows.
- Repeated or resumed checkout preserves the snapshotted fee.
- Provider settlement fee fields remain independent.

---

### Task 1: Backend fee policy and quote

**Files:** Modify gateway settings, cart/checkout services and DTOs; test gateway and checkout services.

- [ ] Write failing tests for literal percentages, rounding, selected-item quote fields, and checkout payable amount.
- [ ] Run the focused tests and confirm failures describe missing fee behavior.
- [ ] Implement the fee policy, quote endpoint, session fields, and authoritative checkout calculation.
- [ ] Run backend tests and confirm they pass.

### Task 2: Checkout summary UI

**Files:** Modify payment gateway hook/selector, cart API/hook/view; add frontend calculation/normalization tests where applicable.

- [ ] Write failing tests for gateway option normalization and quote display data.
- [ ] Run the focused tests and confirm failure.
- [ ] Implement quote loading, fee row, payable cart total, and loading/error checkout guard.
- [ ] Run frontend tests and build.

### Task 3: End-to-end verification

- [ ] Verify backend suite, frontend suite, build, and diff safety.
- [ ] Review the complete payment diff for amount-source, rounding, persistence, and retry correctness.
