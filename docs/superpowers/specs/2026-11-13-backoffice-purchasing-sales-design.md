# Backoffice purchasing, sales and billing design

Final scope incorporating owner answers on 13 November 2026.

## Roles and workflows

SUPER_ADMIN manages vendors, vendor/product purchase prices, purchase orders, receiving, company settings and product HSN/unit metadata. ADMIN and SUPER_ADMIN manage business customers and create manual sales. USER access to supplier cost data is denied; invoice downloads require order ownership or staff authorization.

A vendor can supply any subset of catalog products; a product can have multiple vendor prices. Each mapping records the purchase unit, pieces per unit and purchase price excluding GST. Purchase orders preserve their ordered lines. Drafts can be edited; submitting opens receiving. A receipt records actual product, quantity, unit conversion and price. Substitutions explicitly state how many originally ordered pieces are fulfilled. Partial receipts add only the new actual stock. Posting uses a unique request key, body hash and PO version. Duplicate retries are harmless; stale/different requests fail. Changes require a reason. The remaining balance may be closed with a reason. Posted receipts are immutable; reversal accounting is outside this update.

Business customers may be resellers, schools, colleges, local customers or existing online customers. Offline customers need no login account. Manual orders require a selected active customer, items, quantities and agreed prices. Whole-order discounts are distributed proportionally, including residual paise. Changed prices/discounts require a reason. Orders finalize immediately, deduct stock and issue bills atomically. Admin negotiations publish an after-commit email notification to active superadmins and persist a price-change audit entry. They never wait for approval. Existing order-status/payment rules remain: only superadmins mark payment status or refunds.

## Cost and stock

Every effective sale price, including online prices and discounted manual prices, must be strictly greater than the selected purchase-cost baseline. Unknown costs block sales. Company settings choose:

- HIGHEST: highest per-piece vendor quote or actual receipt cost ever recorded.
- LATEST: most recent posted receipt cost, falling back to highest known cost before the first receipt.
- AVERAGE: weighted cost of stock on hand and incoming pieces; sales reduce quantity without changing the average. Falls back to highest known cost until the first receipt.

Sorted pessimistic product locks prevent overselling and lost updates. Audited stock movements cover receipts, sales, cancellations, opening stock and catalog adjustments. Product editor/CSV adjustments require the original expected stock so a stale snapshot cannot undo a receipt or sale. Optimistic product versions protect other catalog writes. Existing product cache invalidation runs after commit.

## Taxes and bills

Existing product prices remain GST-exclusive. Each product has its combined GST rate, HSN and base unit. Same-state supply uses CGST + SGST (or UTGST for applicable territories); interstate supply uses IGST. The shipping state determines online place of supply; manual sales can choose a destination, defaulting to the customer's state. Billing and delivery addresses are captured separately. The existing shipping-charge calculation is retained; changing the delivery-charge tax policy is outside this update.

Seller identity and cost policy live in company_detail. Development mode is the default until the owner supplies registered business details. Live billing validates seller address/state, GSTIN when registered, and each product's HSN. Unregistered businesses charge no GST. Missing seller state produces an explicitly estimated development bill.

The backend creates an immutable invoice snapshot in the same transaction as the order, stock and tax totals. Numbers are serialized by company/fiscal-year sequence and fit 16 characters. PDFBox 3.0.8 with embedded OFL Noto Sans renders A4 invoices using backend/docs/Bill_template.png as reference: seller/buyer panels, invoice metadata, delivery destination, numbered item table, HSN, unit, quantity, rate, amount, tax components, totals in words, tax summary, declaration and signatory. Long invoices paginate and repeat item headers. Later customer/catalog/company changes cannot alter an issued bill. Legacy orders without snapshots are not reconstructed using today's prices/taxes.

## Operations and limits

Run the additive PostgreSQL migration before starting the new backend on an existing database. It relaxes customer/order login requirements, adds stock and bill metadata, creates backoffice tables and backfills historical stock markers without modifying balances. Configure vendor costs before opening checkout and configure company/HSN details before live tax billing. SMTP delivery failures do not roll back sales; the price-change audit remains available in the console. This implementation does not claim government e-invoice/IRN filing, credit-note accounting or receipt reversal support.
