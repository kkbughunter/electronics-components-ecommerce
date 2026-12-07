# Forgiving Product Search Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Make partial, spaced, punctuated and slightly misspelled product queries return useful ranked results.

**Architecture:** Replace the four duplicated product search queries with a custom JPA repository fragment. Use normalized SQL expressions, escaped LIKE predicates, a ranked direct pass and bounded regex typo fallback only when the complete direct result set is empty. Retain API/service signatures and database pagination.

**Tech Stack:** Java 21, Spring Data JPA Criteria API, PostgreSQL, H2 repository integration tests, React/Vite.

**Spec:** `docs/superpowers/specs/2026-12-07-product-search-design.md`

## Global Constraints

- No new dependency, database extension or external search service.
- Preserve public visibility, category filters, page counts and API signatures.
- Maximum 200 query characters and 12 terms; fuzzy alphabetic terms 5–16 characters, up to three terms.
- Leave existing unrelated workspace edits intact; deliver reviewable working-tree changes without committing or publishing.

## Review Focus

1. An empty later page must not trigger fuzzy results inconsistent with the first page.
2. SQL wildcards must be treated as literals, not match the entire catalog.
3. Numeric model differences must not be corrected to another component.
4. Products without categories and non-ASCII names must remain searchable.
5. Category and inactive-product constraints must apply to typo fallback too.

### Task 1: Database matching and ranking

**Files:**
- Add `backend/src/main/java/com/astraval/ecommercebackend/modules/product/ProductSearchRepository.java` and `ProductSearchRepositoryImpl.java`.
- Modify `backend/src/main/java/com/astraval/ecommercebackend/modules/product/ProductRepository.java`.
- Add `backend/src/test/java/com/astraval/ecommercebackend/modules/product/ProductSearchTests.java`.

**Interfaces:** Keep `searchActiveProducts(String, Pageable)`, `searchAllProducts(String, Pageable)`, `searchProductsByCategory(Integer, String, Pageable)`, and `searchActiveProductsByCategory(Integer, String, Pageable)` returning `Page<Product>`.

- [x] Write integration tests using literal Arduino Uno fixtures for the four user queries, reordered words, name/description/category combinations, fallback typos, exact-first ranking, literal wildcards, bounds, Unicode, active/category filtering and pagination (including an empty later page).
- [x] Run `./gradlew.bat test --tests '*ProductSearchTests' --console=plain`; confirm missing matching behavior fails assertions.
- [x] Implement the fragment, common normalization, escaped LIKE matching, deterministic ranking, count-based fallback, and paged database queries.
- [x] Rerun product tests, then the full backend test suite. Search tests pass; four unrelated full-suite failures were reproduced at the original commit (details below).

### Task 2: Search experience and deployment compatibility

**Files:**
- Modify `backend/src/main/java/com/astraval/ecommercebackend/modules/catalog/CatalogQueryService.java` to version product search cache keys.
- Modify `frontend/src/features/client/views/ClientHomeView.jsx` for ranking and no-results guidance.

**Interfaces:** Existing search query and response contract remains unchanged.

- [x] Version only product-list cache keys so deployed searches cannot reuse the old matching results.
- [x] Show “Best matches first” during a search; suggest shorter names or fewer keywords when results are empty.
- [x] Run `npm test`, `npm run build`, and lint changed JSX. Expected: passing checks; record any existing unrelated failures.
- [x] Review the complete diff against the spec and report verification and any practical limitations.

## Execution record

- Baseline: existing footer has unrelated user changes; do not modify it.
- Ruling: user explicitly requested implementation after the proposed options, so execute without another design approval round. Work in the supplied checkout to leave changes immediately available to the user; no branch/history changes are needed for this scoped fix.
- Task 1: the original implementation failed 18 of 24 regression cases; the shared repository passes all 24 plus both existing persistence tests.
- Ruling: retain decimal points in both queries and product text so `3.3V` does not collapse to `33V`. Added a regression that failed before correcting the separator rule.
- Review fix: description-only typo search failed a new regression; expanded fallback to all three searchable fields. Replaced per-edit LIKE predicates with a bounded, generated regex per field/term to keep the query small. The pattern contains only alphabetic alternatives and single-letter character classes, never user regex syntax.
- PostgreSQL verification: all 26 search cases pass on a temporary PostgreSQL 17 cluster. Its C locale exposed a query/database case-fold mismatch; folding query literals in SQL alongside product text fixes it. Cluster was stopped after verification. Tests default to isolated H2; optional `SEARCH_TEST_DATABASE_URL`, `SEARCH_TEST_DATABASE_DRIVER`, and `SEARCH_TEST_DATABASE_USER` must point only to a disposable database because the test schema is created and dropped.
- Frontend verification: 61 unit tests pass; production build and changed-file ESLint pass. Build retains the bundle-size advisory. Added `tests/search.browser.mjs`; query submission, API result rendering, category URL, mobile width, and no-results guidance pass using fixtures.
- Broader browser suite: `storefront.browser.mjs` stops at its `Out-of-stock purchase disabled` assertion (line 337). It uses a global positional card selector while the homepage includes collection rails. Search work changes only two text strings in that view; product-card/stock behavior was not modified.
- Performance boundary: matching remains a database scan over the selected catalog; result hydration is paginated and typo queries are bounded. A large catalog would warrant a dedicated indexed search strategy; no large-catalog latency claim is made here.
- Final backend suite: 217 tests, 213 passing, four failures. All 26 search cases pass on H2 and PostgreSQL. An isolated checkout of the original commit `c962317` reproduced all four failures in the 19-test GoogleAuth/Gateway subset:
  - `GoogleAuthTests.verifiedExistingUserKeepsPasswordAndRoles` — mock token-building arguments differ.
  - `GoogleAuthTests.newUserReceivesOnlyDefaultRoleAndCustomerProfile` — mock token-building arguments differ.
  - `GoogleAuthTests.stableSubjectSelectsAccountEvenIfGoogleEmailChanges` — mock token-building arguments differ.
  - `GatewayApiTests.fulfillmentAdminCannotManageCatalogOrFinancialDataButSuperAdminCan` — existing product-creation fixture expects HTTP 201 but receives 400.
- Final independent review: no remaining blocker after the description fallback and bounded-regex fixes. `git diff --check` passes. No unrelated application code or tests were changed to mask baseline failures.
