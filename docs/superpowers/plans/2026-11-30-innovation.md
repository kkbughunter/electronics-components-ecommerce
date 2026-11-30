# Innovation Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Publish and sell maker gadgets through flexible Innovation showcases.
**Architecture:** A project links one existing Product to validated draft and published editorial snapshots. Public pages read published content and current commerce data; the admin editor shares the same renderer.
**Tech Stack:** React 19, React Router, Spring Boot 4, Java 21, JPA/PostgreSQL, existing R2 processing.
**Spec:** `docs/superpowers/specs/2026-11-30-innovation-showcase-design.md`

## Global constraints

- SUPER_ADMIN authors/publishes; anonymous visitors browse; existing customer login required to buy.
- Product remains authoritative for prices, stock, taxes, delivery and orders.
- Draft saves do not change published content. No live payment or invented product data.
- Existing workspace on improvement-update is clean; implement in place under the user's proceed authorization.
- Native execution; one independent review after implementation. No additional approval checkpoint for already authorized work.

## Review focus

- Draft-only media/creator fields cannot leak through public queries.
- Failed cart additions must not navigate to checkout; other items remain unselected on Buy Now.
- Unpublishing and product deactivation are different operations.
- Referenced images cannot be deleted while a draft or published snapshot uses them.
- Stale editor versions must not overwrite another admin's work.

### Task 1: Publishing API and media

Files: create backend `modules/innovation/{InnovationProject,InnovationRepository,InnovationContent,InnovationService,InnovationController,InnovationMediaService,InnovationMediaReference,InnovationMediaReferenceRepository}.java`; tests `modules/innovation/InnovationApiTests.java`; update SecurityConfig, UploadService/UploadRepository, and SQL notes.

Interfaces: public GET `/api/innovation?page=0&size=12&topic=...`, GET `/api/innovation/{slug}`, GET `/api/innovation/product/{productId}`. Admin CRUD-style draft endpoints `/api/admin/innovation`, `/{id}`, `/{id}/publish`, `/{id}/unpublish`, `/{id}/preview`, and `/{id}/media`. JSON envelope follows existing ApiResponse. Save input `{productId,slug,version,content}`; publish/unpublish input `{version}`. Public response `{id,slug,content,product,media,components}`; admin also includes version and status.

- [x] Add integration tests for anonymous visibility, role enforcement, draft isolation, stale version, unsafe links, immutable published slug, stock-zero visibility and product deactivation.
- [x] Run `./gradlew.bat test --tests '*InnovationApiTests'` and observe failure before implementation.
- [x] Implement validated bounded content records, JPA snapshots, atomic publication and live commerce projection. Track references and lock images when saving/deleting. Add owned media using existing processing infrastructure.
- [x] Run focused backend tests plus cart/product/checkout regressions; expected zero failures.

### Task 2: Public renderer and purchase flow

Files: frontend `features/innovation/{api.js,model.js,model.test.js,InnovationGallery.jsx,InnovationDetail.jsx,Showcase.jsx,innovation.css}`, router, ClientTopNav, ProductDetailView, useLogin, ClientCartView, and shared cart-selection helper/tests.

Interfaces: model exposes `emptyContent()`, `newSection(type)`, `videoEmbed(url)`, `safeReturnPath(value)`, `selectedCartIds(ids,excluded,buyNowId)`. Showcase receives `{data,preview}` and renders published or draft content identically.

- [x] Test safe video normalization, safe login returns and Buy Now selection without modifying unrelated items; run node tests RED.
- [x] Implement gallery pagination/filter/featured hero, all seven section types, responsive styles, quantity/cart feedback, login return and cart selection handoff.
- [x] Add public product redirect/badge lookup so linked products reach their showcase.
- [x] Run frontend tests/build/lint; expected clean modified files and successful production build.

### Task 3: Super admin editor

Files: frontend `features/innovation/admin/{InnovationAdmin.jsx,InnovationEditor.jsx,SectionEditor.jsx,MediaPicker.jsx}`, admin routes/navigation and product creation return link.

Interfaces: consumes Task 1 APIs and Task 2 renderer. Draft editor manipulates only validated structured content. Product select/create/edit reuses existing product workflows.

- [x] Implement list/create/edit, section add/move/duplicate/remove, maker fields, topic/featured settings, media upload/refresh, price/stock access, preview sizes and explicit save/publish/unpublish.
- [x] Verify draft persistence, publication errors, version conflicts, image processing states and preview-disabled purchases through mocked browser tests.

### Task 4: Verification and delivery

Files: `frontend/tests/innovation.browser.mjs`, `backend/docs/innovation-schema.sql`, and implementation notes here.

- [x] Run backend regressions and frontend tests/build/lint; record exact results.
- [x] Run desktop/mobile browser checks with fixture APIs and take screenshots; no production data changes.
- [x] Request independent whole-change code review; fix important findings and rerun affected checks.
- [x] Deliver local changes, deployment notes and remaining external requirements (real media/products and configured storage).

## Execution ledger

- Baseline: frontend 50/50 tests pass. Clean improvement-update working tree before implementation.
- Ruling: working in the existing checkout and executing inline avoids an extra workflow-selection approval after the user's explicit proceed instruction.

- Task 1 complete: publishing, media ownership, immutable slugs, version conflicts, public projection, media reference protection and share metadata implemented. Six Innovation API integration tests pass.
- Task 2 complete: gallery, responsive renderer, seven content blocks, maker attribution, purchasing, sign-in return and selective checkout implemented. Four new model tests pass (54 frontend tests total).
- Task 3 complete: admin list/editor, product creation handoff, existing price/stock editor access, media upload/selection, ordering, saved preview and publishing implemented. Browser fixtures cover first draft, repeat preview and publication.
- Task 4 complete: independent review identified stale iframe previews, reserved slug collision and processing-image deletion; all three fixed and covered by regression checks. Desktop/mobile screenshots inspected. No real payments or catalog writes performed.
- Verification: frontend production build passes. Innovation source and browser test lint pass. Repository lint has 25 errors and 2 warnings, reproduced against original d440900 source; none introduced by this feature.
- Verification: full backend suite 176 tests, 172 pass, 4 fail. The same failures reproduce on original d440900: GoogleAuthTests.verifiedExistingUserKeepsPasswordAndRoles, GoogleAuthTests.newUserReceivesOnlyDefaultRoleAndCustomerProfile, GoogleAuthTests.stableSubjectSelectsAccountEvenIfGoogleEmailChanges, GatewayApiTests.fulfillmentAdminCannotManageCatalogOrFinancialDataButSuperAdminCan. These unrelated failures remain unchanged.
- Ruling: existing suite/lint failures are recorded rather than expanding this feature into authentication/payment cleanup. Baseline comparison establishes they predate this implementation.
- Ruling: social previews use an explicit server-rendered share endpoint and Copy share link action, following the existing store pattern. Actual social-network previews require the deployed public host; local checks verify generated metadata only.

## Store admin walkthrough

1. Open **Super Admin > Innovation > Create showcase**.
2. Select an existing gadget, or open **Add a new gadget** to create its product, price, stock, tax and supplier information. Return and refresh the product selector.
3. Enter the project title and URL, then **Save draft** to enable uploads and previews.
4. Upload/select cover and hero images, enter their descriptions, and add story sections and maker details. Confirm permission to publish.
5. Use **Save & preview** to inspect desktop/mobile presentation. Publish when ready. Out-of-stock gadgets retain their story page with buying disabled.
6. Price and stock edits use the linked product's existing editor. They apply immediately; editorial drafts remain separate from the live story.

## Deployment

- Deploy backend and frontend together. No production deployment was performed during this task.
- With JPA_DDL_AUTO=validate/none, apply `backend/docs/innovation-schema.sql` first. Default update creates the additive tables.
- Existing image storage and processing configuration is required for uploads. No media or products are seeded.
- Public routes: `/innovation` and `/innovation/:slug`. Admin: `/superadmin/innovation`.
- Direct social links use `/api/innovation/:slug/share`, with the existing frontend.url setting pointing to the public frontend.
- Test-only screenshots are in the OS temporary directory: innovation-gallery-desktop.png, innovation-showcase-desktop.png, innovation-showcase-mobile.png, innovation-editor-mobile.png.
