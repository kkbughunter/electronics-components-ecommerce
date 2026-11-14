export const isCheckoutComplete = (session) =>
  session?.status === "COMPLETED" && !!session?.order?.orderId;

export const checkoutMessage = (session) => {
  if (isCheckoutComplete(session)) return `Order ${session.order.orderNumber} placed. Payment confirmed.`;
  if (session?.status === "PAID_REVIEW") return "Payment received. Your order needs review before it can be created. Do not pay again.";
  if (session?.status === "CLOSED") return "Checkout closed. Your cart is saved. If payment is processing, check its status before paying again.";
  return "Payment has not been confirmed yet. Your cart is saved. If you were charged, check the status here before trying again.";
};

// Verify before reopening a provider session and after every SDK outcome, including dismissal.
export async function completeCheckout(session, { verify, open }, resume = true) {
  if (!session?.checkoutId) throw new Error("Checkout session is unavailable. Refresh your cart.");
  let current = await verify(session.checkoutId);
  if (current?.status !== "PENDING" || !resume) return current;
  let sdkError;
  try { await open(current); } catch (error) { sdkError = error; }
  try { current = await verify(session.checkoutId); }
  catch {
    throw new Error("Unable to confirm payment status. Your cart is saved. Check this checkout's status before paying again.");
  }
  if (sdkError && current?.status === "PENDING") throw sdkError;
  return current;
}
