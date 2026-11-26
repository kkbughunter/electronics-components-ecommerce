# Provider Fees and Free-Delivery Coupons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the common checkout fee with transparent Razorpay/Cashfree fee-plus-GST calculations and add concurrency-safe, super-admin-managed free-delivery coupons.

**Architecture:** Keep the existing payment adapters and gateway settings, add a focused coupon domain with row-locked reservations/redemptions, and integrate both into the existing authoritative quote/start/finalize checkout flow. Financial values and coupon policy are snapshotted on checkout; React screens consume only backend-calculated amounts.

**Tech Stack:** Java 21, Spring Boot 4, Spring Data JPA, PostgreSQL/H2, JUnit/AssertJ, React 19, Vite, Node test runner, Playwright browser scripts.

**Spec:** `docs/superpowers/specs/2026-11-26-cashfree-gateway-fees-free-delivery-coupons-design.md`

## Global Constraints

- Razorpay fee is 2.00%; Cashfree fee is 1.95%; fee GST is 18.00% of the provider fee only.
- Calculate and `HALF_UP` round provider fee and provider-fee GST separately to two decimals.
- Apply the free-delivery discount before calculating provider fees.
- One free-delivery coupon per checkout; codes are normalized uppercase and never trusted from a prior browser quote.
- Coupon usage limits count redeemed plus non-expired reservations and are enforced under a coupon row lock.
- Existing pending checkouts retain their snapshotted total and use legacy fee presentation.
- Preserve the unrelated untracked `frontend/tests/auth.browser.mjs` file.

## Review Focus

- A provider fee GST regression must never calculate 18% of the whole order; Task 1 pins literal INR 1,000 examples.
- Two simultaneous attempts at the last coupon use must yield one reservation and one exhausted response; Task 3 includes a concurrency test.
- A duplicate webhook/status check must not create a second order or coupon redemption; Task 3 includes idempotency coverage.
- A coupon on INR 0 delivery must fail without consuming usage; Task 2 tests this validation.
- Expired and manually closed checkouts must release reservations, while late verified payment remains auditable and fulfilled/reviewed safely; Task 3 covers both branches.

---

### Task 1: Provider-specific fee and GST calculation

**Files:**
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/payment/GatewaySettingsService.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/payment/GatewaySettingsController.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/checkout/CheckoutSession.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/checkout/CheckoutQuoteResponse.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/cart/dto/CartCheckoutResponse.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/checkout/CheckoutService.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/backoffice/CompanyService.java`
- Modify: `frontend/src/features/backoffice/CompanyView.jsx`
- Test: `backend/src/test/java/com/astraval/ecommercebackend/modules/payment/GatewaySettingsServiceTests.java`
- Test: `backend/src/test/java/com/astraval/ecommercebackend/modules/checkout/CheckoutFlowTests.java`

**Interfaces:**
- Produces: `GatewaySettingsService.FeeBreakdown(providerRate, providerFee, feeGstRate, providerFeeGst, totalCharge)` and public gateway options containing `feePercentage` and `feeGstPercentage`.
- Produces: quote/checkout response fields `paymentFeePercentage`, `paymentFeeAmount`, `paymentFeeGstPercentage`, `paymentFeeGstAmount`, and `totalAmount`.

- [ ] **Step 1: Write failing literal fee tests** for INR 1,000.00 asserting Razorpay fee 20.00, fee GST 3.60, charge 23.60 and Cashfree fee 19.50, fee GST 3.51, charge 23.01; assert company common fee settings do not affect either result.
- [ ] **Step 2: Run `cd backend; .\gradlew.bat test --tests "*GatewaySettingsServiceTests"`** and confirm failure is due to the missing fee-GST contract.
- [ ] **Step 3: Implement the fixed-rate fee breakdown**, remove `CompanyService` from fee calculation, extend gateway/checkout contracts and session snapshots, and preserve legacy sessions with fee breakdown version `LEGACY_COMBINED`.
- [ ] **Step 4: Remove the common checkout-fee controls** from `CompanyView.jsx` and retire the writable fee-policy endpoint/DTO without dropping legacy database columns.
- [ ] **Step 5: Run the focused backend tests**, then `cd backend; .\gradlew.bat test`, and confirm all pass.
- [ ] **Step 6: Commit** with `feat: calculate provider fee gst separately`.

### Task 2: Free-delivery coupon domain and super-admin API

**Files:**
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/coupon/FreeDeliveryCoupon.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/coupon/CouponUsage.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/coupon/CouponUsageStatus.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/coupon/FreeDeliveryCouponRepository.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/coupon/CouponUsageRepository.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/coupon/CouponService.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/coupon/CouponController.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/coupon/dto/CouponDtos.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/config/SecurityConfig.java`
- Test: `backend/src/test/java/com/astraval/ecommercebackend/modules/coupon/CouponServiceTests.java`
- Test: `backend/src/test/java/com/astraval/ecommercebackend/modules/coupon/CouponApiTests.java`

**Interfaces:**
- Produces: `CouponService.validateForQuote(code, userId, merchandiseSubtotal, deliveryFee, now) -> CouponApplication` without reserving.
- Produces: super-admin CRUD at `/api/admin/coupons`, normalized code validation, counts, and safe mutation rules.
- Produces: locked repository lookup used by Task 3.

- [ ] **Step 1: Write failing domain tests** for normalization, case-insensitive uniqueness, active window, minimum subtotal, disabled state, zero delivery, invalid limits, immutable code, and editing limits below committed counts.
- [ ] **Step 2: Run `cd backend; .\gradlew.bat test --tests "*CouponServiceTests"`** and confirm failure because the coupon domain is absent.
- [ ] **Step 3: Implement entities, constraints, repositories, DTO validation, and quote-only validation** with safe customer messages and explicit UTC instants.
- [ ] **Step 4: Write failing API authorization tests** proving `SUPER_ADMIN` can manage coupons and `ADMIN`/`USER` cannot.
- [ ] **Step 5: Implement controller endpoints and security matchers**, including delete-only-when-never-used behavior.
- [ ] **Step 6: Run both coupon test classes and the full backend suite.**
- [ ] **Step 7: Commit** with `feat: add managed free delivery coupons`.

### Task 3: Coupon reservation, checkout snapshot, and redemption

**Files:**
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/cart/dto/CheckoutCartRequest.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/cart/CartService.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/checkout/CheckoutSnapshot.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/checkout/CheckoutSession.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/checkout/CheckoutQuoteResponse.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/checkout/CheckoutService.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/checkout/CheckoutQueueExpiryJob.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/order/Order.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/order/OrderService.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/order/dto/OrderDetailResponse.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/order/dto/OrderSummaryResponse.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/coupon/CouponService.java`
- Test: `backend/src/test/java/com/astraval/ecommercebackend/modules/checkout/CheckoutFlowTests.java`
- Test: `backend/src/test/java/com/astraval/ecommercebackend/modules/coupon/CouponCheckoutConcurrencyTests.java`

**Interfaces:**
- Consumes: Task 1 fee breakdown and Task 2 coupon validation/locked repository.
- Produces: optional `couponCode` request input, quote fields `couponCode`, `originalShippingFee`, `couponDiscountAmount`, and checkout reservation/redemption lifecycle.

- [ ] **Step 1: Write failing checkout quote tests** showing free delivery removes exactly shipping, preserves merchandise tax, and calculates provider fee/GST from the discounted total.
- [ ] **Step 2: Run the focused checkout tests** and confirm the quote ignores the requested coupon.
- [ ] **Step 3: Integrate coupon quote application and snapshot fields** into order preparation and checkout response contracts without creating usage records during quote.
- [ ] **Step 4: Write failing reservation tests** for global/per-customer exhaustion, one reservation per checkout, two-thread final-use contention, close/expiry release, and grandparented live reservations.
- [ ] **Step 5: Implement row-locked reservation/release/redeem methods** and connect them to checkout start, close, expiry, provider reconciliation, and paid finalization.
- [ ] **Step 6: Write failing idempotency/late-payment tests** proving repeated verification creates one redemption/order and a valid late provider payment records a late audit outcome rather than silently rejecting paid money.
- [ ] **Step 7: Implement idempotent redemption and order coupon snapshots**, keeping original shipping plus discount on the order.
- [ ] **Step 8: Run all focused tests and `cd backend; .\gradlew.bat test`.**
- [ ] **Step 9: Commit** with `feat: apply free delivery coupons at checkout`.

### Task 4: Super-admin coupon management UI

**Files:**
- Create: `frontend/src/core/api/couponApi.js`
- Create: `frontend/src/features/admin/views/AdminCouponsView.jsx`
- Create: `frontend/src/features/admin/utils/couponForm.js`
- Create: `frontend/src/features/admin/utils/couponForm.test.js`
- Modify: `frontend/src/features/admin/routes.jsx`
- Modify: `frontend/src/features/admin/components/AdminConsoleLayout.jsx`
- Test: `frontend/tests/coupons-admin.browser.mjs`

**Interfaces:**
- Consumes: Task 2 `/api/admin/coupons` contracts.
- Produces: super-admin list/create/edit/enable/disable/delete UI with counts and validation feedback.

- [ ] **Step 1: Write failing unit tests** for form normalization, ISO date conversion, nullable-limit handling, and numeric validation.
- [ ] **Step 2: Run `cd frontend; npm test -- src/features/admin/utils/couponForm.test.js`** and confirm failure because the utility is absent.
- [ ] **Step 3: Implement the API client, form utility, route/nav item, and accessible responsive management screen.**
- [ ] **Step 4: Write and run the browser flow** for create, edit, disable, validation failure preservation, and delete restrictions.
- [ ] **Step 5: Run `cd frontend; npm test`, `npm run lint`, and `npm run build`.**
- [ ] **Step 6: Commit** with `feat: manage coupons from super admin`.

### Task 5: Customer coupon and transparent fee UI

**Files:**
- Modify: `frontend/src/features/client/hooks/useCheckoutQuote.js`
- Modify: `frontend/src/features/client/hooks/useCart.js`
- Modify: `frontend/src/features/client/views/ClientCartView.jsx`
- Modify: `frontend/src/features/client/components/PaymentGatewaySelector.jsx`
- Modify: `frontend/src/core/utils/paymentCheckout.js`
- Test: `frontend/tests/checkout-fee.browser.mjs`
- Create: `frontend/tests/free-delivery-coupon.browser.mjs`

**Interfaces:**
- Consumes: Tasks 1 and 3 quote/checkout contracts.
- Produces: apply/remove coupon controls, automatic requote, separate provider fee and fee-GST display, and final payable disclosure.

- [ ] **Step 1: Update browser fixtures first** and add failing assertions for Apply/Remove, normalized code, free-delivery discount, provider fee, fee GST, payable total, gateway re-quote, and invalid/exhausted feedback.
- [ ] **Step 2: Run the browser tests against the current frontend** and confirm failures are due to missing controls and fee-GST rows.
- [ ] **Step 3: Implement coupon state and request propagation** through quote and checkout, clearing only on explicit removal or completed checkout.
- [ ] **Step 4: Implement the cart summary disclosure and loading/stale guards**, using backend amounts without client-side financial calculations.
- [ ] **Step 5: Run frontend unit tests, both browser flows, lint, and build.**
- [ ] **Step 6: Commit** with `feat: apply free delivery coupon in cart`.

### Task 6: Migration, documentation, and full verification

**Files:**
- Create: `backend/docs/migrations/2026-11-26-provider-fees-free-delivery-coupons.sql`
- Modify: `backend/docs/payment-gateways.md`
- Create: `backend/docs/free-delivery-coupons.md`
- Modify: `frontend/tests/storefront.browser.mjs`
- Test: all backend and frontend suites.

**Interfaces:**
- Consumes: final entity/column names from Tasks 1-3.
- Produces: deployable PostgreSQL migration and operator instructions.

- [ ] **Step 1: Write the migration** with coupon tables, indexes, unique constraints, checkout/order snapshot columns, and legacy fee-breakdown backfill; keep legacy common-fee columns non-destructively.
- [ ] **Step 2: Add a migration/schema test or H2 integration assertion** that fresh and migrated shapes support coupon checkout.
- [ ] **Step 3: Update operator documentation** for credentials, provider toggles, fee math, coupon lifecycle, deployment order, and sandbox acceptance checks.
- [ ] **Step 4: Run fresh verification:** `cd backend; .\gradlew.bat clean test`, then `cd frontend; npm test`, `npm run lint`, and `npm run build`.
- [ ] **Step 5: Run available Playwright checkout/admin/storefront scripts** and report any environment-only blocker by exact command and output.
- [ ] **Step 6: Review `git diff --check`, `git status --short`, and the design requirement checklist**, ensuring `frontend/tests/auth.browser.mjs` remains untouched.
- [ ] **Step 7: Commit** with `docs: add coupon and provider fee rollout`.
