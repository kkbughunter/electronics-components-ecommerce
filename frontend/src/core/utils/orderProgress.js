export const ORDER_STEPS = ["Paid", "Confirmed", "Packed", "Shipped by Villpo"];

export function getOrderProgress(order) {
  if (["CANCELLED", "RETURNED", "REFUNDED", "REFUND_IN_PROCESS", "RETURN_REQUESTED"].includes(order?.status)) return -1;
  if (["SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(order?.status)) return 3;
  if (order?.status === "PACKED") return 2;
  if (order?.status === "CONFIRMED") return 1;
  return order?.paymentStatus === "PAID" ? 0 : -1;
}

export function orderStatusLabel(order) {
  if (order?.status === "SHIPPED") return "Shipped by Villpo";
  if (order?.status === "PLACED") return order.paymentStatus === "PAID" ? "Paid" : "Awaiting payment";
  return String(order?.status || "Pending").toLowerCase().replaceAll("_", " ").replace(/^./, c => c.toUpperCase());
}
