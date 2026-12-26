/** Gateway fee maths for the admin order page; matches FinanceService.gatewayCharge on the server. */
export const PAID_PAYMENT_STATUSES = ["SUCCESS", "CAPTURED", "PAID"];
const round = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/**
 * Razorpay reports its fee including GST (and the GST on its own); Cashfree's fields are separate.
 * customerCharge is what checkout added on top of the order total (the online payment charge).
 */
export function paymentBreakdown(payment, orderTotal) {
  if (!payment) return null;
  const amount = round(payment.amount ?? 0);
  const fee = Number(payment.gatewayFee || 0);
  const gst = Number(payment.gatewayFeeGst || 0);
  const deduction = round(payment.gateway === "RAZORPAY" ? Math.max(fee, gst) : fee + gst);
  const feeGst = round(Math.min(gst, deduction));
  const customerCharge = round(amount - Number(orderTotal || 0));
  return {
    amount,
    reported: payment.gatewayFee != null && deduction > 0,
    fee: round(deduction - feeGst),
    gst: feeGst,
    deduction,
    customerCharge: customerCharge > 0 ? customerCharge : 0,
    net: round(amount - deduction),
  };
}

/** A completed Razorpay payment whose fee Razorpay had not reported when the order was placed. */
export const needsFeeRefresh = (payment) => payment?.gateway === "RAZORPAY" && PAID_PAYMENT_STATUSES.includes(payment.status)
  && Boolean(payment.gatewayPaymentId) && !(Number(payment.gatewayFee) > 0);
