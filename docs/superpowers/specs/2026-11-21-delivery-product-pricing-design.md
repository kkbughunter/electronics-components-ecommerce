# Delivery, Checkout Fee, and Product Pricing Design

## Intent

Give the superadmin one setup area for India-only delivery pricing and the optional customer payment collection fee, while making product creation/editing clearer and every selling/vendor price change auditable.

## Design

- Persist one delivery row per Indian state and 0.5 kg slab (0.5 through 3.0 kg). The quote selects the shipping-address state and rounds the order's total weight up to the next slab. Orders above 3 kg are rejected until the catalog/cart is split.
- Store a company-level `collectPaymentFee` switch and `paymentFeePercentage` (default 2%). When disabled, quote and checkout snapshot zero fee and the cart hides the fee row. Gateway settlement fees remain separate.
- Keep add and update product experiences at dedicated routes/files. A reusable profit calculator shows purchase-cost-policy baseline, the configured collection-fee cost (always included for profitability even when not collected from the customer), selling price, and estimated profit.
- Append customer selling-price history when `Product.price` changes and vendor price history when a vendor mapping's unit price changes. Never overwrite history rows.

## Constraints

- Deliver only to Indian states/union territories represented by the existing state-code list.
- Delivery prices are non-negative INR values; slabs are exactly 0.5 kg through 3.0 kg.
- Money uses two-decimal `HALF_UP` rounding.
- Superadmin alone can alter company fee policy and delivery slabs.
- Existing gateway fee and checkout session fields remain compatible; pending sessions keep their snapshots.

## Approaches

- JSON delivery matrix in company settings: fewer tables, but poor validation and querying.
- Zone templates plus state assignment: less data entry, but does not meet the explicit per-state control requirement.
- Normalized state/slab rows (selected): strongest validation, simple lookup, and direct per-state editing.

The selected normalized approach fits the existing Spring/JPA setup and keeps checkout authoritative.
