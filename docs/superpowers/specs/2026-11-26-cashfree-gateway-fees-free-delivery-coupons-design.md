# Provider Fees and Free-Delivery Coupons Design

## Intent

Give the super admin control over which online payment providers customers may use, charge a transparent provider-specific payment fee, and let the super admin issue controlled free-delivery coupon codes. Customers must see the exact coupon discount, provider fee, GST on that provider fee, and final payable amount before opening a payment checkout.

Cashfree and the super-admin gateway switches already exist in this codebase. This work will harden that implementation, replace the current common customer payment-fee setting with fixed provider-specific rates, and add the free-delivery coupon lifecycle.

## Goals

- Keep Razorpay and Cashfree independently enabled or disabled by a `SUPER_ADMIN`; when both are available, let the customer choose.
- Charge Razorpay at 2.00% plus 18% GST on that fee only.
- Charge Cashfree at 1.95% plus 18% GST on that fee only.
- Calculate the provider charge after all order discounts, including free delivery.
- Add persistent free-delivery coupons managed by a super admin.
- Enforce coupon activity dates, minimum merchandise subtotal, total usage limit, and per-customer usage limit on the server.
- Prevent concurrent checkouts from oversubscribing a coupon's final available uses.
- Snapshot every financial input used for payment and retain an auditable coupon redemption history.

## Non-goals

- Flat-amount or percentage coupons.
- Product-, category-, or customer-targeted coupons.
- Coupon stacking or more than one coupon per checkout.
- Storing payment-provider secrets in the database or browser.
- Deriving the amount to charge from browser-submitted totals.
- Changing provider settlement-fee reconciliation; provider-reported settlement fees remain separate from the customer-facing payment charge.

## Constraints and financial rules

- All money is INR and rounded to two decimals with `HALF_UP` at each named calculation step.
- `discountedOrderTotal = merchandiseSubtotal + tax + deliveryFee - couponDiscount`.
- A free-delivery coupon sets `couponDiscount` to the actual delivery fee, never more. It does not reduce merchandise value or merchandise GST.
- `providerFee = round(discountedOrderTotal * providerRate / 100, 2)`.
- `providerFeeGst = round(providerFee * 18 / 100, 2)`.
- `payableTotal = discountedOrderTotal + providerFee + providerFeeGst`.
- Razorpay uses `providerRate = 2.00`; Cashfree uses `providerRate = 1.95`. The 18% calculation applies only to `providerFee`, not to the order total.
- Example for a discounted order total of INR 1,000.00: Razorpay is INR 20.00 fee + INR 3.60 fee GST = INR 1,023.60 payable; Cashfree is INR 19.50 fee + INR 3.51 fee GST = INR 1,023.01 payable.
- The backend is authoritative. Quote and checkout both perform validation and calculation; checkout snapshots the accepted values.
- Existing pending checkout sessions retain their snapshotted amounts and are not repriced after deployment or an admin setting change.
- The obsolete common payment-fee controls are removed from the super-admin UI and ignored by checkout. Legacy database columns may remain for a backward-compatible migration but have no effect on new payments.

## Chosen approach

### Payment providers

Retain the existing provider adapter structure, Cashfree hosted checkout, signed webhooks, server-side status reconciliation, and independent gateway settings. Keep credentials in backend environment variables. An enabled provider without configured credentials is unavailable and cannot be enabled by the API. Webhooks remain accepted for in-flight payments after a provider is disabled.

The public gateway-options response includes each provider's base fee rate and the 18% fee-GST rate. The super-admin screen shows whether each provider is configured, enabled, and available. The customer selector appears only for available providers; a single available provider is selected automatically, while two available providers require or retain an explicit customer choice.

The checkout quote and session expose separate `providerFeeAmount` and `providerFeeGstAmount` values, plus their percentages. The UI displays separate rows for the coupon discount, provider fee, GST on provider fee, and final payable total. The payment provider receives only the server-snapshotted `payableTotal`.

### Coupons and administration

Add a `free_delivery_coupons` table and super-admin CRUD endpoints/screen. A coupon contains:

- immutable identifier and normalized code;
- optional display description;
- enabled status;
- inclusive `activeFrom` and exclusive `activeUntil` instants;
- minimum merchandise subtotal, before delivery, tax, and discount;
- optional global usage limit (`null` means unlimited);
- optional per-customer usage limit (`null` means unlimited);
- created/modified audit fields and timestamps.

Codes are trimmed, converted to uppercase, unique case-insensitively, and limited to 4-32 ASCII letters, digits, and hyphens. Limits, when supplied, must be positive. `activeUntil` must be after `activeFrom`. Minimum subtotal is non-negative. A coupon with historical reservations or redemptions is never hard-deleted; the super admin disables it instead. Code is immutable once saved so historical records remain understandable.

The admin list shows status, validity, minimum subtotal, limits, successful redemption count, and currently reserved count. Admins may create, edit allowed policy fields, enable/disable, and delete only never-used coupons. All mutation endpoints require `SUPER_ADMIN` independently of frontend route protection.

### Customer coupon flow

The cart accepts one coupon code with Apply and Remove actions. Applying calls the authoritative quote endpoint using selected product IDs, selected gateway, and coupon code. A successful quote returns the normalized code, original delivery fee, coupon discount, discounted order total, provider-fee breakdown, and payable total. An invalid, disabled, expired, not-yet-active, below-minimum, or exhausted coupon returns a specific safe error and does not alter the quote.

Changing cart contents or gateway automatically requotes the applied code. Checkout is disabled while a quote is stale or loading. The checkout request sends the code again; the server does not trust the prior quote.

### Reservations, redemption, and concurrency

Add a `coupon_usages` table with states `RESERVED`, `REDEEMED`, `RELEASED`, a coupon/customer/checkout relationship, expiry time, and timestamps. The checkout transaction locks the coupon row, releases its expired reservations, counts redeemed plus live reserved usages against both limits, revalidates all rules, and creates one reservation tied uniquely to the checkout session. This guarantees that the last available use cannot be promised to multiple simultaneous payments.

A reservation expires with the existing checkout payment window. Closing or expiring an unpaid checkout releases it. A verified successful payment converts the same reservation to `REDEEMED` in the order-finalization transaction and records the resulting order ID. Repeated webhooks or status checks are idempotent because checkout ID and order ID are unique in coupon usage. Failed or abandoned payments never count as redemptions after release/expiry.

Before an expiry job releases a reservation, it reconciles the payment with the provider. Provider sessions created for new coupon checkouts use the same payment deadline wherever the provider supports an expiry. If a provider nevertheless confirms a valid matching payment after the reservation was released, the store honors the paid amount: it records a late redemption even if that makes the coupon exceed its nominal limit, flags the checkout for an audit note, and never silently cancels or under-fulfills a paid customer order.

The coupon snapshot stored with checkout includes coupon ID, normalized code, original delivery fee, discount amount, and the rules that were validated. The finalized order stores the coupon ID/code and keeps the original delivery fee plus `discountAmount = deliveryFee`; its total is reduced by that discount. Historical orders do not change when a coupon is later edited or disabled.

## Data and API boundaries

- Coupon entities, validation, locking, reservation, and redemption live in a dedicated coupon module.
- Checkout requests gain optional `couponCode`; no coupon state is persisted on the cart itself.
- Checkout snapshots and sessions gain the coupon snapshot/reservation reference and explicit provider-fee/GST snapshot fields.
- Order and order responses gain nullable coupon ID/code. Existing `discountAmount` represents the snapshotted free-delivery discount.
- Coupon management endpoints live under `/api/admin/coupons`; quote/application remains part of the existing authenticated cart checkout API.
- Database migration creates coupon tables/indexes, adds checkout/order snapshot columns, and preserves existing checkout and order rows.

## Security and failure handling

- Provider credentials and webhook secrets stay backend-only.
- Payment success is accepted only after existing signature verification plus server-to-provider amount/currency reconciliation.
- Coupon validation and money calculations never trust browser values.
- Coupon row locking and unique constraints enforce limits under concurrency; UI checks are informational only.
- Disabling a coupon prevents new reservations but does not invalidate a paid order or a payment already holding a live reservation.
- A free-delivery coupon is not applicable when the calculated delivery fee is already INR 0.00, and no usage is reserved or redeemed in that case.
- Existing live reservations are grandfathered under their coupon snapshots when policy fields are edited. The admin API rejects lowering a global or per-customer limit below the corresponding redeemed plus live-reserved count. Date and minimum-subtotal edits affect only new reservations; disabling still blocks new reservations immediately.
- If payment succeeds but order finalization needs review, the reservation remains attached to that paid checkout and is not made available to another buyer.
- Logs and API responses never expose provider secrets; admin actions retain normal audit metadata.

## Testing and rollout

Backend tests cover exact fee/GST rounding, both providers, free-delivery calculations, every coupon validation branch, case-insensitive uniqueness, global/per-customer limits, concurrent final-use reservation, expiry/release, idempotent redemption, authorization, and payment amount reconciliation. Frontend tests cover gateway selection, fee disclosure, coupon apply/remove/requote, safe errors, and disabled checkout while a quote is stale.

Rollout includes an explicit PostgreSQL migration. Sandbox acceptance tests exercise Razorpay and Cashfree success, dismissal, retry, duplicate signed webhooks, provider disablement with an in-flight payment, the final coupon use under two simultaneous checkouts, and an expired reservation becoming usable again.

## Approaches considered

- Persistent managed coupons with reservations and redemption history: selected because it provides auditability, admin control, and correct limits under concurrent checkout.
- Persistent coupons without reservations: rejected because two customers could both pay using the last globally available use.
- Configuration-only coupon codes: rejected because it lacks expiry, usage limits, history, and practical super-admin management.

## Builder calls

- Use the repository's existing Spring Boot/JPA and React patterns rather than introducing a coupon library.
- Use database constraints as a second line of defense, with service-level validation providing readable errors.
- Preserve legacy financial columns in the first migration when dropping them would create unnecessary deployment risk; remove their UI/API influence immediately.
- Mark pre-deployment pending sessions with a legacy fee-breakdown version. Expose their existing combined `paymentFeeAmount` unchanged and a zero fee-GST component rather than inventing a historical split; label it as a legacy payment fee in pending-checkout UI.
- Keep free-delivery coupon presentation in the cart summary rather than introducing a separate promotions page for customers.
