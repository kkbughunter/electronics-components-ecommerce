# Backoffice setup and operation

This update adds the Backoffice menu to the existing console. Superadmins manage Vendors, Purchase orders, Company details and Price changes. Admins and superadmins can manage Business customers and Create sale.

## Upgrade an existing database

1. Back up PostgreSQL and stop application writers.
2. Run [2026-11-13-backoffice.sql](migrations/2026-11-13-backoffice.sql) and then [2026-11-21-payment-fee-policy.sql](migrations/2026-11-21-payment-fee-policy.sql) against a staging copy. Verify them, then apply both to the target database before starting this backend version. Hibernate schema updates alone do not reliably backfill existing rows or enforce the payment-fee constraints.
3. Start the backend and frontend together. The migration preserves stock balances; it records opening audit entries and does not invent purchase costs or historical tax invoices.
4. Create vendor/product mappings for existing products to establish purchase costs. **Unknown costs block new sales**, including online checkout. Ensure catalog sale prices exceed the selected cost policy before reopening checkout.
5. In Company details, configure the real seller name, address, state, GST registration/GSTIN, invoice prefix, phone and email. Set each product's HSN and sale unit. The product GST percentage is the **combined** rate; prices exclude GST.
6. Enable live billing after verifying these settings. Until then, PDFs are explicitly marked **DEVELOPMENT BILL – NOT A TAX INVOICE**. Missing seller state produces estimated GST. An unregistered company charges no GST.
7. Keep the existing SMTP configuration enabled to deliver order and negotiation notifications. Active ADMIN/SUPER_ADMIN accounts receive new-order emails; only active SUPER_ADMIN accounts receive admin-negotiation notices. Failed email delivery is logged; orders stay committed and negotiation history remains in Price changes.

## Purchase-cost policy

Company details offers `HIGHEST`, `LATEST`, and `AVERAGE`:

| Policy | Baseline |
| --- | --- |
| Highest known | Highest per-piece vendor quote or actual receipt cost ever recorded |
| Latest receipt | Most recent actual received per-piece cost |
| Weighted average | Existing on-hand quantity × its average cost, plus incoming quantity × actual cost, divided by the resulting quantity |

Latest and average fall back to highest known cost until receipts establish those values. Policies compare tax-exclusive purchase and sale values. Item and whole-order discounts must leave **every item's effective price strictly above** its baseline. Superadmins have no bypass. Changing policy affects subsequent sales, never existing bills.

## Purchasing and receiving

Create a vendor, then use Products & prices to map supplied catalog products. The same product may belong to several vendors. Define purchase units and pieces per unit: for example, 1 BOX × 10 pieces adds 10 catalog pieces when received.

Open Purchase order in the superadmin navigation, then Create Purchase Order. Create and edit use the same page. Select a vendor first; mapped components appear first with their per-piece prices. Show more lists other active catalog components and opens a vendor-mapping dialog before adding one. Enter individual quantities and per-piece prices, plus delivery price. Saving an order also updates its vendor item prices.

Purchase orders never change stock. Create Order saves an ORDERED purchase. Create & mark as received saves the order and a receipt together, and the order moves to RECEIVED without changing stock. Delivery is included in the order total but is not allocated to component purchase costs. Unreceived DRAFT/ORDERED purchases can be edited; received or closed orders cannot. Creation retries using the same request key return the original order without adding stock again.

In Receive delivery, enter only the new delivery's quantity, leaving other lines at zero. For substitutes, explicitly record how many originally ordered pieces are fulfilled. For the same product, fulfilled and received pieces must match. Only products mapped to the vendor can be received. Historical orders retain support for their original unit conversions.

For deployments with Hibernate schema updates disabled, apply `src/main/resources/db/manual/V20261128__purchase_delivery.sql` before deploying this change.

Purchase orders now open at `/superadmin/purchases/{id}` with their own details page. Create/update redirects there; older `?orderId=` links redirect there too.

If vendor mapping fails with `LongJavaType.next` / `current is null`, legacy products have null optimistic-lock versions. With application writers stopped, run `src/main/resources/db/manual/V20261128__repair_product_versions.sql` against the application database, then restart. This repair is required even when Hibernate schema updates are enabled: those updates do not backfill existing rows. The repair initializes only null versions and adds a default and NOT NULL constraint, preserving existing versions, stock and prices.

Each posted receipt updates purchase-cost baselines and fulfilled quantities. It does not change stock; stock is changed only by sales, returns, opening balances and product stock adjustments. Retry protection prevents double receipt. Stale versions require reloading the purchase order. Partial receipts remain open; close an unreceived balance with a reason. Posted receipts preserve their original details and cannot be edited or reversed through this release. Inspect receipt history before making any operational correction. Product stock adjustments are separately audited.

## Delivery charges

Online orders pay one fixed delivery charge for their shipping state, whatever the number of items or weight. Set it in Setup → Delivery charges (`/superadmin/company#delivery-charges`, `GET/PUT /api/admin/delivery-charges`, SUPER_ADMIN only):

- **Standard delivery charge**: paid by every state without its own charge, and by addresses whose state is not recognised (default ₹85).
- **State charges**: states that pay their own price instead (default: Tamil Nadu ₹65). Add, change or remove them freely; each state appears at most once.
- **Maximum order weight**: carts heavier than this cannot be checked out as one order (default 3 kg). The cart still shows its delivery charge; checkout explains the limit.

Customers type their state freely, so matching ignores case, spaces and punctuation and accepts common abbreviations and older names (`TN`, `Tamilnadu`, `Orissa`, `Pondicherry`, `J&K`). The same matching sets the GST place of supply. The cart, the checkout quote and the paid order all use the default shipping address's state. The Google Merchant feed advertises the standard charge.

The settings live in `delivery_setting` and `delivery_state_charge` and are seeded on first start. For deployments with Hibernate schema updates disabled, apply `src/main/resources/db/manual/V20261221__fixed_delivery_charges.sql` before deploying. The old weight-slab table `delivery_rate` is no longer read; the script shows how to drop it.

## Direct sales and bills

Create/select a business customer, then add items and quantities in Create sale. Change per-piece prices or apply an order discount with a reason. Review the server-calculated tax totals, then create the order. Stock deduction and bill issuance happen together; a bill validation failure rolls back the entire sale. Admin price changes notify superadmins immediately and **do not wait for approval**.

Payment starts as PENDING. Use the existing superadmin order payment-status controls to record payment; this update does not give admins payment verification authority or add a separate cash/tender ledger.

Download bill PDF from the sale confirmation, order details or invoice listing. The backend generates the PDF using Apache PDFBox and embedded Noto Sans (license in `src/main/resources/fonts/OFL.txt`). It follows `Bill_template.png`, supports multiple pages and stores immutable seller, buyer, delivery, product and tax details. Current billing and shipping addresses are captured separately. Old orders without verified snapshots remain legacy orders; the system will not invent historic tax invoices.

Same-state supply splits GST into CGST + SGST/UTGST; interstate supply uses IGST. Place of supply defaults to shipping state online and customer state for manual sales, with a manual destination override. The existing delivery-fee calculation/tax policy is retained. Government e-invoice/IRN submission, receipt reversal and credit-note workflows are outside this release.

## Verification

Backend: `gradlew.bat test`. Frontend: `npm test`, `npm run build`, and `npx eslint src/features/backoffice`. Browser: start Vite, then run `node tests/backoffice.browser.mjs` using the optional Playwright setup in `frontend/tests/README.md`. Browser API calls are mocked; integration tests use H2 and mock email. PostgreSQL staging migration and real SMTP delivery must be verified in the deployment environment.
