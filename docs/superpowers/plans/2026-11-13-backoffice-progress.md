# Execution ledger ? plan: 2026-11-13-backoffice-purchasing-sales.md

- Existing feature branch: Order-book-keeping. Preserve user-staged backend/docs/Bill_template.png.
- Ruling: implement inline in the existing feature branch, without another worktree ? user requested direct continuation in this IDE workspace; changes remain uncommitted for review.
- Owner decisions: immediate negotiated sales with superadmin notifications; no approval wait; all effective selling prices must be strictly above purchase cost; partial receipts supported.
- Owner decision: company_detail.cost_policy is configurable (HIGHEST, LATEST, AVERAGE).
- Ruling: unknown purchase cost blocks new sales ? a strict cost floor cannot be enforced without a known cost; existing catalog must be mapped to vendors before checkout.
- Ruling: retain existing GST-exclusive prices and use development bills until real seller details are configured ? owner did not supply business identity; live billing requires settings and HSN codes.
- Ruling: reuse existing superadmin payment-status workflow ? the requested manual-sale feature does not grant admins payment-verification authority or add a separate tender ledger.
- Ruling: receipt details are editable before posting; posted receipts are immutable, with further partial receipts supported. No reversal workflow in this update ? avoids changing historical costs after sales; operational stock corrections remain audited product adjustments.
- Ruling: use the backoffice feature folder for UI and a common backend backoffice module ? keeps the new workflows together while retaining existing API conventions.
- Pre-flight: stock writes use sorted pessimistic product locks; product editor/CSV uses expected original stock; PO receipt locks PO; cancellation locks order; invoice numbering locks company settings.
- Tasks 1,2,3,5,6,4: implemented. Schema + stock, vendors/PO/receipts, business customers, tax engine, immutable PDF invoices and immediate manual sale flows are connected.
- Verification: full Gradle suite 99 tests / 0 failures; frontend Node suite 17 / 0; Vite build successful; targeted new-module ESLint successful.
- Browser: tests/backoffice.browser.mjs passed (mocked APIs). Vendor creation/mapping, draft/submit/partial receipt, company cost policy, manual-sale cost rejection/success/download, customer creation, mobile overflow and role menus.
- Remaining: final whole-change review, any required corrections, final verification.
- Verification limit: PostgreSQL migration has not been applied to a production/copied database here. Transaction/concurrency tests use H2 with its own dialect; run the supplied SQL on a staging copy before rollout.
