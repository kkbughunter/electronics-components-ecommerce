# Overall FIFO Reports Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement task-by-task.

**Goal:** Deliver received-batch and order profit reports with shared FIFO allocations.
**Architecture:** Existing InventoryService persists allocations; a read-only reporting service projects lots and orders into shared DTOs. React pages consume one protected report endpoint.
**Tech Stack:** Java 21 / Spring / JPA, React / Tailwind, Gradle and Node tests.
**Spec:** docs/superpowers/specs/2026-12-09-overall-fifo-reports-design.md

## Global Constraints
- No sample import or historical allocation rewrite.
- Received quantities only; separate opening/adjustment stock.
- Preserve selling-price splits, use decimal arithmetic, protect private costs with SUPER_ADMIN access.

## Review Focus
- Receipt chronology differs from cost order: FIFO test with older cheaper lot.
- Returns and unpaid commitments: verify stock and recognized profit independently.
- Discounts and split cents: reconcile batch and order revenue.
- Missing historical allocations: label unavailable, suppress definitive profit.
- Mobile and empty/error states: verify in browser and production build.

## Task 1: FIFO allocation
- [x] Update FinanceInventoryTests to expect oldest received costs, test split/restoration/retries and receipt ordering.
- [x] Run Gradle test to observe failure (expected 400, actual 450), change InventoryService comparator, rerun.

## Task 2: Report projection and endpoint
- [x] Add OverallReportTests for exact user example, receipt-only quantities, returns, unpaid and legacy rows, discount allocation and authorization.
- [x] Implement OverallReportService.report() returning batch and order lists; expose GET /api/admin/finance/overall.
- [x] Verify backend tests, including unchanged sales/finance paths.

## Task 3: Pages and navigation
- [x] Add OverallReportView and OrderProfitView, shared report fetching/formatting, category/search filtering and totals.
- [x] Register super-admin routes and navigation entries.
- [x] Verify frontend tests/build and browser examples, errors and empty states; review final diff.

## Execution decisions
- Work in the user's existing directory on a feature branch to keep changes immediately reviewable.
- Native execution; no repeated approval for already approved implementation.

## Verification and review
- 42 focused backend tests passed (OverallReportTests, FinanceInventoryTests, FinanceApiTests, BackofficeFlowTests, OfflineSalesTests).
- 64 frontend tests passed; production build passed, with the existing bundle-size warning. ESLint passed for the modified application files.
- Playwright fixture checks passed: exact price splits, order 4's split cost/profit, links, search, mobile overflow, retry, empty results and stock mismatch warning. No live transactions created.
- Independent review identified a stock consistency gap. Added a failing mismatch test, then suppressed valuation and added a visible reconciliation warning; tests passed.
- Final full backend suite: 230 tests, 226 passed, four pre-existing failures independently reproduced on unchanged base commit 445bfa2: GoogleAuthTests.verifiedExistingUserKeepsPasswordAndRoles, GoogleAuthTests.newUserReceivesOnlyDefaultRoleAndCustomerProfile, GoogleAuthTests.stableSubjectSelectsAccountEvenIfGoogleEmailChanges, GatewayApiTests.fulfillmentAdminCannotManageCatalogOrFinancialDataButSuperAdminCan. No auth/payment implementation was changed.
- No database views or schema migrations required. No historical allocations rewritten. No sample data imported.
