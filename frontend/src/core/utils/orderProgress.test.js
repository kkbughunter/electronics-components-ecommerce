import test from "node:test";
import assert from "node:assert/strict";
import { ORDER_STEPS, getOrderProgress, orderStatusLabel } from "./orderProgress.js";

test("the shared flow has exactly four stages", () => {
  assert.deepEqual(ORDER_STEPS, ["Paid", "Confirmed", "Packed", "Shipped by Villpo"]);
  assert.equal(getOrderProgress({ status: "PLACED", paymentStatus: "PENDING" }), -1);
  assert.equal(getOrderProgress({ status: "PLACED", paymentStatus: "PAID" }), 0);
  assert.equal(getOrderProgress({ status: "CONFIRMED", paymentStatus: "PAID" }), 1);
  assert.equal(getOrderProgress({ status: "PACKED", paymentStatus: "PAID" }), 2);
  assert.equal(getOrderProgress({ status: "SHIPPED", paymentStatus: "PAID" }), 3);
});
test("legacy delivered records keep their actual status", () => {
  assert.equal(orderStatusLabel({ status: "DELIVERED" }), "Delivered");
  assert.equal(orderStatusLabel({ status: "SHIPPED" }), "Shipped by Villpo");
  assert.equal(getOrderProgress({ status: "DELIVERED" }), 3);
});
test("unpaid and stopped orders do not show completed fulfillment", () => {
  assert.equal(orderStatusLabel({ status: "PLACED", paymentStatus: "PENDING" }), "Awaiting payment");
  for (const status of ["CANCELLED", "RETURNED", "REFUNDED", "REFUND_IN_PROCESS"]) {
    assert.equal(getOrderProgress({ status, paymentStatus: "PAID" }), -1);
  }
});
