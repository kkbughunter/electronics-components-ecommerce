import test from "node:test";
import assert from "node:assert/strict";
import { completeCheckout, isCheckoutComplete, checkoutMessage } from "./checkoutSession.js";

const pending = { checkoutId: "checkout-1", status: "PENDING", totalAmount: 125, currency: "INR", payment: { razorpayOrderId: "provider-1" } };
const completed = { ...pending, status: "COMPLETED", order: { orderId: 42, orderNumber: "ORD-42" } };

test("SDK success alone does not confirm an order", async () => {
  const result = await completeCheckout(pending, { verify: async () => pending, open: async () => ({ success: true }) });
  assert.equal(isCheckoutComplete(result), false);
  assert.match(checkoutMessage(result), /not been confirmed/);
});
test("server verification after dismissal can complete payment", async () => {
  let checks = 0;
  const result = await completeCheckout(pending, { verify: async () => ++checks === 1 ? pending : completed, open: async () => { throw new Error("dismissed"); } });
  assert.equal(isCheckoutComplete(result), true);
  assert.equal(checks, 2);
});
test("already paid and review sessions never open another payment", async () => {
  for (const session of [completed, { ...pending, status: "PAID_REVIEW" }]) {
    const result = await completeCheckout(pending, { verify: async () => session, open: async () => assert.fail("must not open payment") });
    assert.equal(result, session);
  }
  assert.match(checkoutMessage({ status: "PAID_REVIEW" }), /Do not pay again/);
});
test("check status never opens SDK and malformed completion is not success", async () => {
  await completeCheckout(pending, { verify: async () => pending, open: async () => assert.fail("must not open payment") }, false);
  assert.equal(isCheckoutComplete({ status: "COMPLETED", order: null }), false);
});
test("resume uses original verified session amount and provider order", async () => {
  let checks = 0;
  const result = await completeCheckout({ ...pending, totalAmount: 999 }, {
    verify: async () => ++checks === 1 ? pending : completed,
    open: async (session) => { assert.equal(session.totalAmount, 125); assert.equal(session.payment.razorpayOrderId, "provider-1"); },
  });
  assert.equal(result, completed);
});
test("verification network failure cannot report payment success", async () => {
  let checks = 0;
  await assert.rejects(completeCheckout(pending, {
    verify: async () => { if (++checks === 1) return pending; throw new Error("offline"); },
    open: async () => {},
  }), /Check this checkout's status before paying again/);
});
test("failed initial verification never opens a payment", async () => {
  await assert.rejects(completeCheckout(pending, {
    verify: async () => { throw new Error("offline"); },
    open: async () => assert.fail("must not open payment"),
  }), /offline/);
});
test("dismissal with unpaid verification preserves pending status", async () => {
  const result = await completeCheckout(pending, { verify: async () => pending, open: async () => undefined });
  assert.equal(result.status, "PENDING");
  assert.equal(result.order, undefined);
  assert.match(checkoutMessage(result), /cart is saved/);
});
