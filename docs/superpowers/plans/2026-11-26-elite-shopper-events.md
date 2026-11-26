# Elite Shopper Events Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build configurable Elite Shopper events with live paid-spend rankings, FIFO prize movement/reassignment, privacy controls, a public leaderboard, and super-admin management.

**Architecture:** Add an isolated `eliteshopper` Spring module containing configuration entities, a deterministic ranking engine, a persisted achievement projection, and public/admin APIs. Existing payment/order flows publish order-change events; the module recalculates after commit and reconciles before reads. Add matching React feature modules for the public challenge and super-admin console.

**Tech Stack:** Java 21, Spring Boot 4, Spring Data JPA, Spring Security, PostgreSQL/H2, JUnit 5, React 19, React Router 7, Axios, Tailwind CSS, Node test runner.

**Spec:** `docs/superpowers/specs/2026-11-26-elite-shopper-events-design.md`

## Global Constraints

- Exactly three prize positions; thresholds are positive and strictly descending.
- Count one earliest successful payment per registered customer order, including the complete paid amount.
- Remove cancelled, returned, refund-in-process, and refunded orders; deterministically recalculate ranks and FIFO winners.
- One prize per customer; assign position 1, then 2, then 3 from earliest threshold crossings.
- Store event instants in UTC and interpret admin dates/year limits in `Asia/Kolkata`.
- Never expose customer IDs or unmasked names publicly; a signed-in customer may see only their own exact standing.
- Only `SUPER_ADMIN` may mutate events or view unmasked standings.
- Preserve all existing order/payment endpoints and behavior.

## Review Focus

- A successful retry after an earlier failed attempt counts once at the successful time; Task 2 tests this.
- Two customers crossing a threshold at the same timestamp resolve by transaction ID then customer ID; Task 2 tests this.
- A refund after event completion changes derived winners without reopening configuration; Task 2 tests this.
- A future published event is public but contributes no pre-start payments; Task 3 tests this.
- An unauthenticated request and a signed-in request for another customer never leak identity or hidden amount; Task 3 tests this.

---

### Task 1: Event Configuration and Persistence

**Files:**
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperEvent.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperEventStatus.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperPrize.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperAchievement.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperEventRepository.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperPrizeRepository.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperAchievementRepository.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/dto/EliteShopperAdminDtos.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperEventService.java`
- Create: `backend/src/main/resources/db/manual/V20261127__elite_shopper_events.sql`
- Test: `backend/src/test/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperEventServiceTests.java`

**Interfaces:**
- Produces: `EliteShopperEventService.create(CreateEventRequest)`, `update(long, UpdateEventRequest)`, `transition(long, EliteShopperEventStatus)`, `findAdmin(long)`, and `listAdmin()`.
- Produces: three fixed `EliteShopperPrize` rows per event and repositories consumed by Tasks 2–3.

- [ ] Write service tests for required fields, `end > start`, descending thresholds, active linked products, stable slug, overlap rejection, maximum two published events per Asia/Kolkata start year, allowed/terminal transitions, and automatic completion.
- [ ] Run `./gradlew test --tests '*EliteShopperEventServiceTests'`; expect compilation/test failure because the module does not exist.
- [ ] Implement entities, constraints, repositories, DTO validation, lifecycle service, and migration. Use pessimistic event locking for publish/update/transition operations.
- [ ] Run the focused tests; expect PASS.
- [ ] Run `./gradlew compileJava compileTestJava`; expect BUILD SUCCESSFUL.
- [ ] Commit only Task 1 paths with `feat: add elite shopper event configuration`.

### Task 2: Live Ranking, FIFO Prizes, and Reconciliation

**Files:**
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperRankingEngine.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperReconciliationService.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperOrderChangedEvent.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperOrderChangedListener.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperCompletionJob.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/payment/PaymentTransactionRepository.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/payment/PaymentStatusTrackingRepository.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/payment/RazorpayPaymentService.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/payment/CashfreePaymentService.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/modules/order/OrderService.java`
- Test: `backend/src/test/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperRankingEngineTests.java`
- Test: `backend/src/test/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperReconciliationTests.java`

**Interfaces:**
- Consumes: Task 1 event/prize/achievement repositories.
- Produces: `RankingResult EliteShopperRankingEngine.calculate(EventRules, List<QualifyingPayment>)` and `EliteShopperReconciliationService.reconcile(long eventId)`.
- Produces: persisted achievements ordered by rank with total, last-payment time, three nullable crossing times, rank, and nullable prize position.

- [ ] Write pure engine tests for inclusive boundaries, cumulative orders, descending leaderboard, FIFO crossings, tie breakers, one prize per customer, lower-winner movement, occupied higher prize, released-prize reassignment, and refunded-payment removal.
- [ ] Run the engine tests; expect failure because the engine does not exist.
- [ ] Implement the immutable engine records and deterministic calculation; run engine tests to PASS.
- [ ] Write reconciliation tests for full transaction amount, earliest successful attempt, retry deduplication, legacy time/amount fallbacks, event boundary inclusion, invalid order statuses, registered-user requirement, completed-event refund reconciliation, and idempotent projection replacement.
- [ ] Run reconciliation tests; expect failure because querying/persistence/integration is incomplete.
- [ ] Implement authoritative payment queries, projection persistence under event lock, after-commit order-change listener, payment/refund/order-status publishers, and automatic completion job.
- [ ] Run both Task 2 test classes; expect PASS.
- [ ] Run existing payment, order, checkout, and backoffice tests; expect no new failures.
- [ ] Commit Task 2 paths with `feat: calculate elite shopper rankings and winners`.

### Task 3: Public and Super-Admin APIs

**Files:**
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/dto/EliteShopperPublicDtos.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperQueryService.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperPublicController.java`
- Create: `backend/src/main/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperAdminController.java`
- Modify: `backend/src/main/java/com/astraval/ecommercebackend/config/SecurityConfig.java`
- Test: `backend/src/test/java/com/astraval/ecommercebackend/modules/eliteshopper/EliteShopperApiTests.java`

**Interfaces:**
- Consumes: `reconcile(eventId)` and Task 1 admin service.
- Produces: public `GET /api/elite-shopper/events` and `GET /api/elite-shopper/events/{slug}`.
- Produces: super-admin CRUD/lifecycle endpoints under `/api/admin/elite-shopper/events`.
- Produces: public detail DTO with event, prizes, winners, top ten, and optional `myStanding`.

- [ ] Write MockMvc tests for anonymous published/upcoming/history reads, draft privacy, cancelled-public history, masked names, amount toggle, signed-in self standing outside top ten, super-admin full detail, mutation authorization, and no cross-customer leakage.
- [ ] Run `./gradlew test --tests '*EliteShopperApiTests'`; expect failure because endpoints do not exist.
- [ ] Implement query mapping, name masking, optional self resolution from authenticated subject, controllers, API responses, and security matchers.
- [ ] Run API tests; expect PASS.
- [ ] Run all `eliteshopper` tests; expect PASS.
- [ ] Commit Task 3 paths with `feat: expose elite shopper event APIs`.

### Task 4: Super-Admin Event Management Page

**Files:**
- Create: `frontend/src/features/elite-shopper/admin/eliteShopperAdminModel.js`
- Create: `frontend/src/features/elite-shopper/admin/eliteShopperAdminModel.test.js`
- Create: `frontend/src/features/elite-shopper/admin/EliteShopperAdminView.jsx`
- Create: `frontend/src/features/elite-shopper/api.js`
- Modify: `frontend/src/features/admin/routes.jsx`
- Modify: `frontend/src/features/admin/components/AdminConsoleLayout.jsx`

**Interfaces:**
- Consumes: Task 3 admin endpoints and existing public product lookup/detail routes.
- Produces: `/superadmin/elite-shopper` page and Operations navigation item.

- [ ] Write Node tests for local datetime normalization, three-tier threshold validation, request shaping, fixed positions, and editability by status.
- [ ] Run the focused Node test; expect failure because the model does not exist.
- [ ] Implement model helpers and rerun focused tests to PASS.
- [ ] Implement API client and admin page: event list, create/edit form, privacy toggle, product ID/link fields, lifecycle actions, warnings, winner podium, and full leaderboard.
- [ ] Add protected super-admin route/navigation and run ESLint on changed frontend files.
- [ ] Run `npm test` and `npm run build`; expect success apart from documented pre-existing lint failures outside changed files.
- [ ] Commit Task 4 paths with `feat: add elite shopper admin management`.

### Task 5: Public Challenge and Customer Standing Page

**Files:**
- Create: `frontend/src/features/elite-shopper/public/eliteShopperViewModel.js`
- Create: `frontend/src/features/elite-shopper/public/eliteShopperViewModel.test.js`
- Create: `frontend/src/features/elite-shopper/public/EliteShopperView.jsx`
- Create: `frontend/src/features/elite-shopper/routes.jsx`
- Modify: `frontend/src/router.jsx`
- Modify: the existing customer-facing header/navigation component selected during implementation.

**Interfaces:**
- Consumes: Task 3 public endpoints and `frontend/src/features/elite-shopper/api.js`.
- Produces: public `/elite-shopper` route with event history, challenge rules, prize product links, winners, top ten, and authenticated self standing.

- [ ] Write Node tests for amount masking, self-amount visibility, date/status labels, progress/remaining amount, outside-top-ten standing, stable tie display, and `/products/{id}` prize links.
- [ ] Run the focused test; expect failure because the view model does not exist.
- [ ] Implement view-model helpers and rerun focused tests to PASS.
- [ ] Implement the responsive public page and route; render loading, empty, upcoming, active, completed, and cancelled states without leaking identities.
- [ ] Add a discoverable customer navigation link without changing existing protected-route behavior.
- [ ] Run explicit ESLint for all Elite Shopper and modified route/navigation files, `npm test`, and `npm run build`; expect success.
- [ ] Run `./gradlew test`; record any pre-existing failures separately and require all Elite Shopper/payment/order focused tests to pass.
- [ ] Commit Task 5 paths with `feat: add elite shopper challenge page`.

## Final Verification

- [ ] Apply the migration against a disposable PostgreSQL database or validate every statement against the entity schema.
- [ ] Confirm API authorization with anonymous, user, admin, and super-admin identities.
- [ ] Confirm recalculation after Razorpay/Cashfree success and refund/cancel/return transitions.
- [ ] Run backend focused suites, frontend tests, changed-file ESLint, and production build.
- [ ] Request a fresh whole-branch code review against the design and fix all Critical/Important findings.
