import { useEffect, useState } from "react";
import { save } from "../../backoffice/shared/api";
import getApiErrorMessage from "../../../core/utils/apiError";
import { needsFeeRefresh, paymentBreakdown } from "../utils/paymentFees";

const LABELS = { RAZORPAY: "Razorpay", CASHFREE: "Cashfree" };
const Row = ({ label, value, muted = false, strong = false, children }) => (
  <div className="flex items-start justify-between gap-3">
    <span>{label}</span>
    <span className={`text-right ${strong ? "font-semibold text-slate-900" : muted ? "text-slate-400" : "text-slate-800"}`}>{value}{children}</span>
  </div>
);
const refreshFees = (orderId) => save(`/admin/orders/${orderId}/payment/refresh-fees`, {}, "post");

/**
 * What the customer paid and what the gateway kept. A Razorpay fee that was not reported when the order was
 * placed is fetched again automatically (super admins), or with "Refresh from Razorpay".
 */
export default function PaymentGatewaySummary({ orderId, payment, orderTotal, paymentStatus, money, canRefresh }) {
  const [fetched, setFetched] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const autoRefresh = canRefresh && needsFeeRefresh(payment);

  useEffect(() => {
    if (!autoRefresh) return;
    let active = true;
    refreshFees(orderId)
      .then((fees) => { if (active) setFetched({ orderId, ...fees }); })
      .catch((error) => { if (active) setRefreshError(getApiErrorMessage(error, "Couldn't reach Razorpay for the fee.")); });
    return () => { active = false; };
  }, [autoRefresh, orderId]);

  const refresh = async () => {
    setRefreshing(true); setRefreshError("");
    try { setFetched({ orderId, ...(await refreshFees(orderId)) }); }
    catch (error) { setRefreshError(getApiErrorMessage(error, "Couldn't reach Razorpay for the fee.")); }
    finally { setRefreshing(false); }
  };

  const current = fetched?.orderId === orderId && fetched.reported ? { ...payment, gatewayFee: fetched.gatewayFee, gatewayFeeGst: fetched.gatewayFeeGst } : payment;
  const result = paymentBreakdown(current, orderTotal);
  const label = LABELS[payment?.gateway] || payment?.gateway || "Gateway";
  const checking = autoRefresh && !fetched && !refreshError;
  const notReported = checking ? "Checking with Razorpay…" : fetched?.orderId === orderId && !fetched.reported ? "Not reported by Razorpay yet" : "Not reported yet";

  return <div className="space-y-2">
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Payment gateway</p>
    <Row label="Gateway" value={payment ? label : "No payment started"} muted={!payment} />
    <Row label="Payment status" value={paymentStatus || "-"} />
    {payment && <>
      <Row label="Gateway payment ID" value={payment.gatewayPaymentId || "-"} muted={!payment.gatewayPaymentId} />
      <Row label="Customer paid" value={money(result.amount)} strong />
      {result.customerCharge > 0 && <Row label="incl. online payment charge" value={money(result.customerCharge)} muted />}
      <Row label={`${label} fee`} value={result.reported ? money(result.fee) : notReported} muted={!result.reported} />
      {result.reported && <Row label="GST on the fee" value={money(result.gst)} />}
      {result.reported && <Row label="Net received" value={money(result.net)} strong />}
      {result.reported && payment.gateway === "RAZORPAY" && <p className="text-xs text-slate-500">Razorpay deducted {money(result.deduction)} in total (fee + GST).</p>}
      {canRefresh && payment.gateway === "RAZORPAY" && payment.gatewayPaymentId && <button type="button" onClick={refresh} disabled={refreshing || checking} className="text-xs font-semibold text-blue-700 hover:underline disabled:opacity-50">{refreshing ? "Refreshing…" : "Refresh from Razorpay"}</button>}
      {refreshError && <p role="alert" className="text-xs text-rose-600">{refreshError}</p>}
    </>}
  </div>;
}
