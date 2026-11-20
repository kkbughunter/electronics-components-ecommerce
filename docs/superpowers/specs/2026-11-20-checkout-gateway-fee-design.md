# Checkout Gateway Fee Design

## Intent

Show the customer the selected payment gateway commission before checkout and charge exactly the displayed amount. Cashfree uses 1.95%; Razorpay uses 2.00%.

## Design

The backend is authoritative. It produces a quote for the selected cart rows and gateway, calculating `paymentFee = round(baseTotal * percentage / 100, 2)` and `payableTotal = baseTotal + paymentFee`. Checkout repeats the calculation, snapshots the percentage and fee on the checkout session, and sends the payable total to the provider. The product order and tax invoice retain their merchandise/shipping/tax total; the customer payment transaction records the higher payable amount.

The cart UI requests a quote whenever selected products or the gateway changes. It displays Items, Subtotal, Shipping, the selected gateway fee, Tax, and Cart total before enabling checkout. A failed or loading quote disables checkout so an unconfirmed amount cannot be charged.

## Considered approaches

- Frontend-only fee calculation: rejected because the display and provider charge could diverge.
- Add the fee only when checkout starts: rejected because the customer would not see the final amount before clicking.
- Backend preview plus checkout revalidation: selected because it gives an accurate preview and an authoritative charge despite cart or catalog changes.

## Constraints

- INR values use two-decimal `HALF_UP` rounding.
- Provider-reported settlement fees remain separate from the customer-facing payment fee.
- Existing pending checkout sessions keep their original snapshotted fee.
