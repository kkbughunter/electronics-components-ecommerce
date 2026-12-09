# Overall and order profit reports

Approved scope: received stock only; oldest received batch consumed first (FIFO), including sales spanning batches. Preserve each sale's quantity and actual selling price. Add category/item/vendor/batch reporting and a separate order profit page. Never import the example data.

## Approach
Use persisted stock movement allocations for both reports and change future allocation ordering to receipt time, then batch ID. A report-only FIFO simulation would disagree with inventory and returns; rewriting historical allocations would alter recorded accounts. Existing allocations therefore remain intact and are disclosed in the UI. This is an implementation decision because approval did not explicitly request a historical rewrite.

Reports are all-time, super-admin only, with search/category filters and category/grand totals. Purchase quantities and values come from purchase receipt lots. Other opening/adjustment lots are explicitly labelled, not counted as received purchases. Stock balances include actual reservations, returns and adjustments. Order lines show their individual batch splits. Pending orders are visible as unpaid commitments; paid, non-reversed orders contribute sales. Refunded orders whose stock has not returned retain their inventory loss. Unknown allocations/costs remain visibly unknown, never fabricated as zero.

Profit is merchandise revenue excluding GST, after discounts, less inventory cost; delivery, gateway fees and other expenses remain in Finance. Allocate actual merchandise revenue proportionally across order lines and batches with residual cents assigned to the final share, so the reports reconcile. Actual quoted selling prices remain separate from discount-adjusted revenue.

Example acceptance: received 5 at 325 then 25 at 310; sell 4 at 385 then 2 at 365. First batch breakdown is 4 x 385 + 1 x 365, profit 280; second is 1 x 365, profit 55; remaining stock 24 worth 7440. Order profits 240 and 95.
