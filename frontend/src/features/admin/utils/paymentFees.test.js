import { test } from "node:test";
import assert from "node:assert/strict";
import { needsFeeRefresh, paymentBreakdown } from "./paymentFees.js";

test("Razorpay's fee already includes its GST", () => {
  const result = paymentBreakdown({ gateway: "RAZORPAY", amount: 4419.94, gatewayFee: 104.32, gatewayFeeGst: 15.91 }, 4318);
  assert.deepEqual(result, { amount: 4419.94, reported: true, fee: 88.41, gst: 15.91, deduction: 104.32, customerCharge: 101.94, net: 4315.62 });
});

test("Cashfree reports fee and GST separately", () => {
  const result = paymentBreakdown({ gateway: "CASHFREE", amount: 1000, gatewayFee: 20, gatewayFeeGst: 3.6 }, 1000);
  assert.equal(result.deduction, 23.6);
  assert.equal(result.fee, 20);
  assert.equal(result.customerCharge, 0);
  assert.equal(result.net, 976.4);
});

test("unreported fees are not shown as zero", () => {
  assert.equal(paymentBreakdown({ gateway: "RAZORPAY", amount: 100, gatewayFee: null, gatewayFeeGst: null }, 100).reported, false);
  assert.equal(paymentBreakdown({ gateway: "RAZORPAY", amount: 100, gatewayFee: 0, gatewayFeeGst: 0 }, 100).reported, false);
  assert.equal(paymentBreakdown(null, 100), null);
});

test("only completed Razorpay payments without a fee are refreshed", () => {
  const paid = { gateway: "RAZORPAY", status: "SUCCESS", gatewayPaymentId: "pay_1", gatewayFee: 0 };
  assert.equal(needsFeeRefresh(paid), true);
  assert.equal(needsFeeRefresh({ ...paid, gatewayFee: null }), true);
  assert.equal(needsFeeRefresh({ ...paid, gatewayFee: 12 }), false);
  assert.equal(needsFeeRefresh({ ...paid, status: "FAILED" }), false);
  assert.equal(needsFeeRefresh({ ...paid, gateway: "CASHFREE" }), false);
  assert.equal(needsFeeRefresh({ ...paid, gatewayPaymentId: null }), false);
});
