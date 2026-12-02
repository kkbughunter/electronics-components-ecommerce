# Finance and highest-cost inventory

User request: replace spreadsheet-based income, expense, profit and stock tracking inside the existing app. Consume the highest purchase-price batch first. Build tracking first; keep Excel history separate (explicit user choice).

## Decisions

Use the existing Spring/JPA and React admin application. A receipt creates a batch with quantity and per-piece purchase cost; sales allocate descending cost, then oldest batch ID for ties. Store allocations and exact total cost on stock movements and order lines. Quotes must never rewrite stock or past costs. Cancellation and received returns restore the original allocations once. A refund without a physical return does not create stock.

Existing stock becomes a clearly labelled estimated opening batch at its existing valuation when first changed. Missing costs stay unknown, never silently zero. Super admins can enter original opening batches while they remain unconsumed; quantities must match existing stock. This is reconciliation, not an Excel import. New purchase costs are stored to four decimals; totals are rounded only for presentation.

Finance is a management report by order creation date and current payment/status, not a statutory ledger or bank balance. Paid, non-cancelled orders contribute sales excluding sales GST and cost of sold stock. Returned/cancelled orders reverse revenue; any stock not returned retains its cost as a loss. Unpaid committed orders are separately identified. Actual gateway charges and tax are included once, including charges retained on cancelled/refunded payments. Other income/expenses have entry dates, category, reference, optional order link, and audit trail. Supplier payments, wallet topups, capital contributions and drawings are cash-only entries, excluded from profit; buying unsold goods must not expense them again. Purchase freight can be explicitly entered as an operating expense. No automatic assumption that a purchase receipt was paid.

Net result = sales excluding sales GST + other income - sold/lost inventory cost - gateway charges - operating expenses - negative inventory adjustments. Purchase amounts are costs as entered (including any unrecovered purchase taxes); no automatic input-tax credit. Cash-only totals are labelled recorded movements, not account balances. Missing sale costs suppress definitive net profit; estimated legacy costs make the result provisional. Stock table is current inventory regardless of report dates.

Entries are append-only with an audited void action, idempotent request keys, server-side decimal/date/category validation, and super-admin access. Order costs stay private. Existing pricing-floor policies are independent of HIFO inventory depletion.

## Workbook findings

ESP32-C3 6 x 225 and 25 x 200, sell 2: cost 450, remaining 4 x 225 + 25 x 200 = 5900. Spreadsheet revenue 479 gives gross profit 29; sales sheet appears to total 479.50. The workbook incorrectly uses selling price for COGS, contains a mismatched purchase total, malformed formula and invalid date. Keep it untouched.

## Acceptance

Two-lot and spanning-lot sales, exact restoration and retries; quote isolation; pre-existing stock estimates; missing cost warnings; cost privacy; income/expense and cash-only classifications; void/retry/date/auth validation; manual and paid online checkout integration; usable responsive Finance UI. Existing baseline failures are recorded separately.
