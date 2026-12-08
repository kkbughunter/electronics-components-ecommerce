# Offline Sales Implementation Plan

**Goal:** Admins and super admins can select or create an offline customer, create a sales order, and track it alongside online orders with an explicit source label.

**Design:** Extend the existing `/backoffice/orders` flow, which already creates normal `ORD-...` orders with `source=BACKOFFICE`, deducts stock, issues invoices, and protects retries. Expose it in both staff menus and Orders. Add an inline customer drawer that selects the new customer without losing sale lines. Keep the existing preview/confirmation and payment permissions; a newly created order remains payment-pending until recorded using existing controls. Inventory-page work is deferred.

**Approach:** Reuse existing customer/order endpoints and the shared order records, rather than create a second offline order store or a separate numbering scheme. Customer choices are active LOCAL/RESELLER/SCHOOL/COLLEGE records. Saved customer names and addresses must display in Orders and order details. Add online/offline source filtering at the paginated backend query, not only on the current page.

**Tech stack:** Existing Spring/JPA backend and React admin UI; no new dependencies or schema migration.

## Tasks

- [ ] Backend regression tests: both staff roles can create customer/sale; normal ID, source and buyer details appear in Orders; retries do not duplicate stock/order; source filtering counts/pages work; ordinary users cannot create local sales.
- [ ] Extend admin order summaries with buyer fields and add validated optional source filtering to the listing endpoint. Preserve legacy online source semantics and existing payment permissions.
- [ ] Expose Offline sales and Customers navigation for both staff roles; add Create offline order action in Orders.
- [ ] Add inline create-customer drawer to the sales form, automatic selection, clear pending-payment confirmation and safe loading/error states. Add shared Online/Offline badges to order list/details and show offline address snapshots.
- [ ] Browser-check both roles, drawer validation/retry, draft preservation, order creation and View order, labels/filters and mobile width. Run backend affected tests, frontend tests/build/lint, then review.

## Review focus

- Customers must not be confused with website accounts; creating a local customer does not create login credentials.
- Offline orders must stay in the existing order list and retain their saved customer/address snapshots.
- Changing customer or items invalidates the quote; retrying creation retains the same request key.
- Source filters must affect full result counts and reset pagination.
- Payment is not silently marked paid; cost, stock, role and invoice rules remain enforced on the server.

## Execution notes

- User deferred Inventory and requested this work instead; no Inventory code was written.
- Earlier search changes and unrelated footer changes are staged in the shared workspace; preserve them.
- Existing full backend baseline has four known failures: three GoogleAuthTests and GatewayApiTests product-creation fixture. Existing storefront browser suite has a positional stock-button assertion failure.
