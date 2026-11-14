# Paid checkout and complete product creation

User authorized implementation and explicitly waived design approvals.

Goal: no online order, stock movement, invoice or cart removal until provider-confirmed payment; require product tax, supplier and cost data at creation.

Implementation:
- [ ] Reproduce premature cart removal with a regression test.
- [ ] Store an immutable checkout quote independently of orders. Reuse payment sessions for retries; verify captured/successful payment server-side for both gateways.
- [ ] Finalize once under database locks: paid order, inventory, invoice, payment record and purchased cart quantities in one transaction. Support signed webhooks and customer status checks.
- [ ] Preserve paid-but-unfulfilled checkouts for support if stock sells out, without overselling or charging again. Keep the cart and disclose the state to the customer and administrators.
- [ ] Disable the old unpaid online order creation entry point; retain existing order payment history and manual backoffice sales.
- [ ] Require HSN, active supplier mapping, purchase cost and listing details; publish after image upload succeeds.
- [ ] Verify pending/failed/cancelled payments, duplicate callbacks, authorization, amount/currency mismatches, quote immutability, partial-cart purchases, stock races, product validation, frontend build and full test suites.

No stock reservation is introduced: inventory remains available until payment completes. A paid checkout with insufficient stock is explicitly held for fulfillment/refund review, never silently lost or oversold. Historical unpaid orders are not automatically deleted or restocked.
