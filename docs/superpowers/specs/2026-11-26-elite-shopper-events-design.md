# Elite Shopper Events Design

## Intent

Add a reusable Elite Shopper challenge that the business can run up to twice per calendar year. A super admin configures each event and its three prizes. Customers see a public challenge page, a privacy-safe top-ten leaderboard, and—when signed in—their own exact rank and progress.

## Confirmed Rules

- Events have configurable names (for example, `Elite Shopper-2026`), descriptions, start/end dates, and publication state.
- Exactly three prize positions exist. Their meanings and order are fixed; only their qualifying amounts, prize text, and linked products are editable.
- Qualifying spend is the complete amount successfully paid, including merchandise, discounts as applied, GST, delivery, and payment-provider fees.
- Cancelled, returned, and refunded orders contribute zero. Results are recalculated and prizes are reassigned automatically when an order stops qualifying.
- A customer can hold only one prize.
- Winners are determined FIFO. For each tier, the customer who first reaches its threshold wins, subject to already holding a higher prize.
- Prize assignment is recalculated from highest tier to lowest tier. A lower-tier winner who later qualifies for a vacant higher tier moves up, releasing the lower prize to the next eligible customer.
- An occupied higher prize is not displaced by somebody who qualifies later.
- The leaderboard is ordered by valid cumulative paid amount descending. Equal amounts are ordered by the time the customer reached that amount, then by stable customer ID.
- The super admin controls whether leaderboard amounts are public. A signed-in customer always sees their own exact spend and rank.

## Approaches Considered

1. **Persistent events with live calculation (selected).** Store configuration and durable event/achievement data, recalculate from authoritative payments on changes and reconcile on reads. This is immediate, auditable, and resilient to refunds.
2. **Calculate everything on each request.** Less stored state, but slower and harder to audit or reconcile reliably.
3. **Scheduled snapshots.** Fast reads, but rankings and released prizes can remain stale.

## Data Model

### `elite_shopper_events`

- ID, unique slug, display name, description/about text.
- Start and end instants stored in UTC; admin inputs and calendar-year limits use `Asia/Kolkata`.
- Status: `DRAFT`, `PUBLISHED`, `COMPLETED`, or `CANCELLED`.
- `published_at` records whether the event was ever public.
- `show_amounts` privacy setting.
- Audit fields.
- Published events cannot overlap. At most two published/non-cancelled events may start in one calendar year. Drafts do not count toward this limit.

### `elite_shopper_prizes`

- Event ID and fixed position `1`, `2`, or `3`, unique together.
- Positive qualifying amount. Position 1 amount must be greater than position 2, which must be greater than position 3.
- Prize text and required product ID. Product links use the existing product-detail route.

### `elite_shopper_achievements`

- Event ID, customer/user identity, valid paid total, last qualifying-payment time, rank, eligible tier-crossing times, and recalculation timestamp.
- Prize position is nullable and unique per event when assigned.
- This is a derived, replaceable projection. Orders and payment records remain authoritative.

Persisting the projection makes reads fast and results auditable; reconciliation can rebuild it without changing source orders.

## Qualifying Payments and Time

- Count one successful final payment per order; retries must never double count. If inconsistent legacy data contains multiple successful attempts, the attempt with the earliest successful status event is authoritative; transaction ID breaks exact ties.
- The qualifying time is the earliest payment-status event that moved the successful transaction to `SUCCESS`, `CAPTURED`, or `PAID`. Legacy paid orders without that event fall back to the successful transaction timestamp, then the order creation time.
- Use the successfully paid transaction amount. If legacy data lacks it, fall back to the order total.
- Only orders owned by a registered customer/user participate.
- Orders with payment status other than paid, or order status `CANCELLED`, `RETURNED`, `REFUND_IN_PROCESS`, or `REFUNDED`, do not participate.
- The successful payment time must fall inside the event interval, inclusive.

## Calculation and FIFO Assignment

For each event, qualifying payments are processed per customer in chronological order. The first timestamp at which cumulative spend reaches each threshold is stored.

Assignments are rebuilt deterministically:

1. Position 1 goes to the unassigned customer with the earliest position-1 crossing.
2. Position 2 goes to the remaining customer with the earliest position-2 crossing.
3. Position 3 goes to the remaining customer with the earliest position-3 crossing.
4. Crossing-time ties use successful transaction ID, then customer ID.

This naturally moves a lower winner upward when a higher position is vacant and releases the old position. Refunds rebuild totals, crossings, ranks, and assignments in one transaction.

Recalculation runs after confirmed payment, cancellation, return, refund-state changes, event publication/configuration edits, and through an idempotent reconciliation method invoked before results are returned. Concurrent recalculations lock the event row so each published result is internally consistent.

## API and Security

Public/read API:

- List current and past published events.
- Read an event, three prizes, winners, and top ten.
- Anonymous results always mask customer names and omit identity fields.
- If `show_amounts` is false, other customers' amounts are omitted/masked.
- An authenticated customer response additionally contains `myStanding`: exact rank, valid spend, next threshold, remaining amount, and current prize position.

Super-admin API:

- Create, update, publish, complete, cancel, list, and read events.
- Only `SUPER_ADMIN` may mutate events or view unmasked identities and all exact amounts.
- Completed events are read-only. A super admin may edit a published event's thresholds/prizes/dates only while it has not completed; every edit triggers immediate recalculation.
- Allowed transitions are `DRAFT -> PUBLISHED`, `DRAFT -> CANCELLED`, `PUBLISHED -> COMPLETED`, and `PUBLISHED -> CANCELLED`. Completed and cancelled events are terminal.
- A published event becomes completed automatically when its end instant passes. Reconciliation/read processing performs an idempotent transition, backed by a scheduled transition so completion does not depend on page traffic.

API responses use dedicated DTOs and never serialize entities directly.

## Frontend

### Public/customer page

- Route: `/elite-shopper`, with event selection/history when more than one published event exists. Published future events are visible as “Upcoming” before their start time.
- Header with event name, status, date range, and “About this challenge”.
- Three prize cards containing position, current threshold, prize text, and linked product.
- Rules section explaining paid-total inclusion, FIFO, one prize per customer, movement to an available higher prize, and refund reassignment.
- Winner podium and top-ten leaderboard. Names are always privacy-masked for other customers.
- Signed-in “Your standing” panel shows exact place, spend, progress, next target, and whether the customer is outside the top ten.
- When public amounts are disabled, rows show masked values while rank and progress presentation remain useful; the signed-in customer's own amount stays visible.

### Super-admin page

- Route: `/superadmin/elite-shopper`, linked in the Operations navigation.
- Event list plus create/edit form.
- Configure name, description, dates, visibility, status, three ordered thresholds, prize text, and product search/link.
- Preview full leaderboard and winners with unmasked customer identity and amounts.
- Clearly warn that editing a live event recalculates rankings and prize assignments.

## Validation and Lifecycle

- Name, description, valid dates, all three thresholds, prize texts, and linked active products are required before publication.
- End must be after start; duration is otherwise flexible.
- Thresholds must be strictly descending and positive.
- Slugs are stable after publication.
- Date/threshold edits cannot make a published event overlap another event or exceed two published events for its start year.
- Publishing triggers a full calculation, including qualifying payments already recorded within the event dates.
- `COMPLETED` freezes configuration but results can still be reconciled after a later refund so an invalid winner is never retained.
- Cancelling a draft keeps it private. Cancelling an event with `published_at` set keeps it in public history with a cancelled label, but it no longer accepts qualifying spend.

## Migration and Compatibility

- Add one versioned migration for the three tables, constraints, foreign keys, and indexes on event dates, event/customer achievements, and prize positions.
- No existing endpoint or order/payment schema is removed.
- Existing paid orders can participate through the documented legacy timestamp/amount fallbacks.

## Testing

- Event validation: dates, overlap, twice-yearly limit, thresholds, products, status transitions, and authorization.
- Calculation: boundary dates/amounts, multiple orders, full paid amount, retry deduplication, legacy fallbacks, ties, top-ten ordering, and one prize per customer.
- Movement/reassignment: lower winner moves upward, released prize goes to next FIFO customer, occupied higher prize is preserved, and refund/cancel/return removes spend.
- Privacy: anonymous masking, amount visibility toggle, authenticated self standing, and super-admin full view.
- Frontend: form normalization/validation, masked and visible leaderboards, product links, signed-in standing outside top ten, and route protection.

## Non-goals

- Prize shipping, redemption, inventory reservation, or claim workflows.
- More than three prize positions or configurable ranking algorithms.
- Anonymous/guest purchases without a durable customer identity.
