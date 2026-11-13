# Backoffice purchasing, sales and billing implementation plan

Updated to incorporate the owner's decisions: no approval gate, configurable purchase-cost policy, partial deliveries. Design: ../specs/2026-11-13-backoffice-purchasing-sales-design.md. Execution evidence and decisions: 2026-11-13-backoffice-progress.md.

## 1. Schema and stock safety

- [x] Nullable customer/order user association for business customers and direct sales.
- [x] Product cost baselines, HSN, base unit and optimistic version.
- [x] Audited stock movements, sorted product locks and cancellation idempotency.
- [x] Guard stale editor/CSV absolute-stock updates with expectedStockQuantity.
- [x] Add additive PostgreSQL migration and status-aware historical stock markers.
- [x] Verify competing last-piece sales, failed finalization, cancellation and stale edits.
- [ ] Apply migration to a staging PostgreSQL copy before deployment (not executed in this workspace).

## 2. Purchasing

- [x] Vendor and vendor-product price management (superadmin only).
- [x] Purchase-order draft/edit/submit/close workflow.
- [x] Partial receipts with actual product/unit/quantity/price and source PO line.
- [x] Receipt idempotency, expected version, atomic stock/cost changes and receipt history.
- [x] Verify five pieces at 330 = 1650, receipt replay, changed payload rejection, stale version, rollback, unit conversion and substitution.

## 3. Customers

- [x] Independent business customer contacts/types and optional online identity.
- [x] Admin/superadmin list/create/edit UI and role checks.
- [x] Existing customer/order mappers tolerate offline customers.

## 4. Tax and bills

- [x] Shared BigDecimal tax/discount engine and strict effective cost floor.
- [x] GST components, immutable seller/buyer/delivery/item/tax snapshots.
- [x] Configurable company settings and HSN/unit maintenance.
- [x] Transactional invoice sequencing and backend PDFBox renderer with embedded licensed font.
- [x] Invoice PDF downloads for staff/owners, real invoice references and GST breakdowns in order screens.
- [x] Verify local/interstate taxes, discount rounding, immutable data, live-billing rollback, ownership and multipage rendering.

## 5. Manual sales and integration

- [x] Admin/superadmin customer-based sales with editable quantities/prices, order discount and reason.
- [x] Immediate atomic order/stock/invoice finalization with retry key and no approval waiting.
- [x] After-commit new-order and admin-price-change notifications plus persistent price audit.
- [x] Online checkout uses the same cost and tax policy; preserve payment gateway authority.
- [x] Browser scenarios for vendor ? mapping ? PO ? partial receipt, manual sale ? bill and role navigation.

## 6. Verification and delivery

- [x] Full backend tests, frontend unit tests/build and targeted lint.
- [x] Browser workflow/mobile checks with mocked APIs.
- [x] Deployment/configuration documentation.
- [ ] Whole-change review and final verification.

Review focus: stock/cost atomicity; replay/concurrency; existing checkout and null users; purchase-cost privacy; strict post-discount floor across roles; live bill identity/tax validity; immutable history; role access; browser retry state; migration compatibility. PostgreSQL deployment verification and real SMTP delivery remain environment checks.
