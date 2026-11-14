import { useCallback, useEffect, useState } from "react";
import cartApi from "../../../core/api/cartApi";
import getApiErrorMessage from "../../../core/utils/apiError";
import { isCheckoutComplete } from "../../../core/utils/checkoutSession.js";

export default function CheckoutReviews({ onCompleted }) {
  const [reviews, setReviews] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    try { setReviews((await cartApi.getCheckoutReviews())?.data?.data || []); }
    catch (error) { setMessage(getApiErrorMessage(error, "Unable to load paid checkout reviews.")); }
  }, []);
  useEffect(() => {
    let active = true;
    cartApi.getCheckoutReviews().then((response) => {
      if (active) setReviews(response?.data?.data || []);
    }).catch((error) => {
      if (active) setMessage(getApiErrorMessage(error, "Unable to load paid checkout reviews."));
    });
    return () => { active = false; };
  }, []);
  const retry = async (id) => {
    setBusy(true); setMessage("");
    try {
      const result = (await cartApi.retryCheckoutReview(id))?.data?.data;
      if (isCheckoutComplete(result)) {
        setMessage(`Order ${result.order.orderNumber} created. Payment was already received.`);
        await onCompleted();
      } else setMessage(result?.message || "Payment received; order still requires review. Do not ask the customer to pay again.");
      await load();
    } catch (error) { setMessage(getApiErrorMessage(error, "Unable to retry fulfillment. Refresh the review list before retrying.")); }
    finally { setBusy(false); }
  };
  return <section className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
    <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Paid checkouts requiring review</h2>
      <button type="button" disabled={busy} onClick={load} className="rounded border px-3 py-2 text-sm">Refresh</button></div>
    <p className="mt-1 text-sm">Payment has been received. Resolve fulfillment issues and retry creating the order. Do not ask the customer to pay again.</p>
    {message && <p role="status" className="mt-2 text-sm">{message}</p>}
    {!reviews.length && <p className="mt-2 text-sm">No loaded reviews.</p>}
    {reviews.map((review) => <div key={review.checkoutId} className="mt-3 border-t border-amber-200 pt-3 text-sm">
      <p className="font-semibold">Checkout {review.checkoutId} · Customer {review.userId}</p>
      <p>{review.gateway} · {new Intl.NumberFormat("en-IN", { style: "currency", currency: review.currency || "INR" }).format(review.amount || 0)} · Paid {review.paidAt ? new Date(review.paidAt).toLocaleString() : "time unavailable"}</p>
      <p>{review.reason}</p>
      <button type="button" disabled={busy} onClick={() => retry(review.checkoutId)} className="mt-2 rounded-lg border border-amber-700 px-3 py-2 disabled:opacity-50">Retry order creation</button>
    </div>)}
  </section>;
}
