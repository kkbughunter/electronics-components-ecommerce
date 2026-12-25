import OrderProgress from "../../../core/components/OrderProgress";
import { orderStatusLabel } from "../../../core/utils/orderProgress";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getUserRoles } from "../../../core/auth/session";
import orderApi from "../../../core/api/orderApi";
import productApi from "../../../core/api/productApi";
import paymentApi from "../../../core/api/paymentApi";
import OrderTrackingTimeline from "../../../core/components/OrderTrackingTimeline";
import getApiErrorMessage from "../../../core/utils/apiError";
import BillDownloadButton from "../../backoffice/billing/BillDownloadButton";
import TaxBreakdown from "../../backoffice/billing/TaxBreakdown";
import AdminConsoleLayout from "../components/AdminConsoleLayout";
import OrderItemImage from "../components/OrderItemImage";
import OrderSourceBadge from "../../../core/components/OrderSourceBadge";
import ShipmentTracking from "../../../core/components/ShipmentTracking";
import { courierFor, couriersForShippingMethod, isValidAwbNumber, normalizeAwbNumber, requestedCouriers } from "../../../core/utils/couriers";

const ADMIN_STATUS_OPTIONS = ["CONFIRMED", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "RETURN_REQUESTED", "RETURNED", "CANCELLED", "REFUND_IN_PROCESS", "REFUNDED"];
const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"];
// Statuses where the courier and AWB number are asked for (and kept visible once set).
const SHIPMENT_STATUSES = ["PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED"];

const money = (value, currency = "INR") => new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value || 0));
const dateTime = (value) => {
  if (!value) return "-";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
const GATEWAY_LABELS = { RAZORPAY: "Razorpay", CASHFREE: "Cashfree" };
const SummaryRow = ({ label, value, muted = false, strong = false }) => (
  <p className={`flex justify-between gap-3 ${strong ? "border-t border-slate-100 pt-3 text-base font-bold text-slate-900" : ""} ${muted ? "text-slate-400" : ""}`}>
    <span>{label}</span>
    <span className="text-right">{value}</span>
  </p>
);
const addressLine = (address) => [address?.line1, address?.line2, address?.landmark, address?.city, address?.district, address?.state, address?.country, address?.postalCode].map(value => String(value || "").trim()).filter(Boolean).join(", ") || "-";
const AdminOrderDetailView = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const isSuperAdmin = getUserRoles().includes("SUPER_ADMIN");
  const prefix = isSuperAdmin ? "/superadmin" : "/admin";
  const [order, setOrder] = useState(null);
  const [paymentDetails, setPaymentDetails] = useState(null);
  const [productImages, setProductImages] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({ status: "PLACED", paymentStatus: "PENDING", expectedDeliveryDate: "", location: "", note: "", courier: "", awbNumber: "" });

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [detailResponse, paymentResponse] = await Promise.all([
        orderApi.getOrderDetails(orderId),
        isSuperAdmin ? paymentApi.getOrderPaymentDetails(orderId) : Promise.resolve(null),
      ]);
      const data = detailResponse?.data?.data || null;
      setOrder(data);
      setPaymentDetails(paymentResponse?.data?.data || null);
      const productIds = [...new Set((data?.items || []).map(item => item.productId).filter(Boolean))];
      const imageEntries = await Promise.all(productIds.map(async productId => {
        try {
          const response = await productApi.getProductImages(productId);
          const images = response?.data?.data || [];
          const image = images.find(image => image.thumbnailUrl || image.mediumUrl || image.largeUrl);
          return [productId, image ? {
            thumbnail: image.thumbnailUrl || image.mediumUrl || image.largeUrl,
            preview: image.largeUrl || image.mediumUrl || image.thumbnailUrl,
          } : null];
        } catch {
          return [productId, ""];
        }
      }));
      setProductImages(Object.fromEntries(imageEntries));
      if (data) setForm(previous => ({ ...previous, status: data.status || "PLACED", paymentStatus: data.paymentStatus || "PENDING", expectedDeliveryDate: data.expectedDeliveryDate || "", courier: data.courier || "", awbNumber: data.awbNumber || "" }));
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load order details."));
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, orderId]);

  useEffect(() => { loadOrder(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [loadOrder]);

  const totalItems = useMemo(() => (order?.items || []).reduce((total, item) => total + Number(item.quantity || 0), 0), [order?.items]);

  const showShipment = Boolean(order) && (SHIPMENT_STATUSES.includes(form.status) || Boolean(order.courier));
  // Online customers track by AWB; offline sales may be handed over in person.
  const shipmentRequired = form.status === "SHIPPED" && order?.status !== "SHIPPED" && order?.source !== "BACKOFFICE";
  const selectedCourier = courierFor(form.courier);
  const customerCouriers = requestedCouriers(order?.shippingMethod);

  const updateStatus = async (event) => {
    event.preventDefault();
    if (!orderId) return;
    setError("");
    setSuccess("");
    const awbNumber = normalizeAwbNumber(form.awbNumber);
    if (showShipment && Boolean(form.courier) !== Boolean(awbNumber)) {
      setError("Select the courier and enter its AWB number together.");
      return;
    }
    if (showShipment && awbNumber && !isValidAwbNumber(awbNumber)) {
      setError("AWB number must be 4 to 40 letters, digits or hyphens.");
      return;
    }
    setSaving(true);
    try {
      await orderApi.updateAdminOrderStatus(orderId, {
        status: form.status,
        ...(isSuperAdmin ? { paymentStatus: form.paymentStatus } : {}),
        expectedDeliveryDate: form.status === "SHIPPED" ? form.expectedDeliveryDate || null : null,
        location: form.location.trim() || null,
        note: form.note.trim() || null,
        courier: showShipment && form.courier ? form.courier : null,
        awbNumber: showShipment && form.courier ? awbNumber : null,
      });
      setSuccess("Order updated successfully.");
      await loadOrder();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update order status."));
    } finally {
      setSaving(false);
    }
  };

  return <AdminConsoleLayout activeNav="orders" title="Order details" subtitle={order?.orderNumber || `Order #${orderId}`} topActions={<button type="button" onClick={() => navigate(`${prefix}/orders`)} className="h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700">← All orders</button>}>
    {loading ? <p className="rounded-2xl border bg-white p-6 text-sm text-slate-500">Loading order details...</p> : error && !order ? <p className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p> : order ? <div className="space-y-4">
      {error ? <p className="text-sm text-red-600">{error}</p> : null}{success ? <p className="text-sm text-emerald-700">{success}</p> : null}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Order placed {dateTime(order.createdDt)}</p><h2 className="mt-1 text-xl font-bold text-slate-900">{order.orderNumber}</h2><div className="mt-2"><OrderSourceBadge source={order.source} /></div><p className="mt-1 text-sm text-slate-600">{totalItems} items · {money(order.totalAmount, order.currency)}</p></div><div className="flex flex-wrap gap-2"><BillDownloadButton orderId={order.orderId} /></div></div>
        <div className="mt-7"><OrderProgress order={order} /></div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,.8fr)]">
        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-100 px-5 py-4"><h3 className="font-semibold text-slate-900">Items in this order</h3></div><div className="overflow-x-auto"><table className="min-w-full"><thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Component</th><th className="px-5 py-3">Qty</th><th className="px-5 py-3">Unit price</th><th className="px-5 py-3">Total</th></tr></thead><tbody>{(order.items || []).map(item => <tr key={item.orderItemId} className="border-t border-slate-100 text-sm"><td className="px-5 py-3"><div className="flex items-center gap-3">{productImages[item.productId] ? <OrderItemImage key={`${item.productId}-${productImages[item.productId].thumbnail}`} thumbnail={productImages[item.productId].thumbnail} preview={productImages[item.productId].preview} name={item.productName} /> : <div aria-hidden="true" className="h-12 w-12 rounded-lg border border-slate-200 bg-slate-50" />}<span className="font-medium text-slate-800">{item.productName}</span></div></td><td className="px-5 py-3">{item.quantity}</td><td className="px-5 py-3">{money(item.unitPrice, order.currency)}</td><td className="px-5 py-3 font-semibold">{money(item.lineTotal, order.currency)}</td></tr>)}</tbody></table></div></section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="mb-4 font-semibold text-slate-900">Shipment timeline</h3><OrderTrackingTimeline currentStatus={order.status} paymentStatus={order.paymentStatus} expectedDeliveryDate={order.expectedDeliveryDate} trackingEvents={order.tracking || []} trackingId={order.awbNumber || ""} /></section>
        </div>
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="mb-3 font-semibold text-slate-900">Courier</h3>
            <div className="space-y-2 text-sm text-slate-600">
              <SummaryRow label="Courier selected" value={order.courierName || "Not selected yet"} muted={!order.courierName} />
              <SummaryRow label="AWB number" value={order.awbNumber || "-"} muted={!order.awbNumber} />
              <SummaryRow label="Customer's shipping method" value={order.shippingMethod ? String(order.shippingMethod).replaceAll("_", " ") : "-"} />
            </div>
          </section>
          <ShipmentTracking courierName={order.courierName} awbNumber={order.awbNumber} trackingUrl={order.trackingUrl} className="bg-white" />
          <section className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="mb-4 font-semibold text-slate-900">Customer and delivery</h3><div className="space-y-4 text-sm"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Customer</p><p className="mt-1 font-semibold text-slate-900">{[order.customerFirstName, order.customerLastName].filter(Boolean).join(" ") || "-"}</p><p className="text-slate-600">{order.userEmail || "-"}</p><p className="text-slate-600">{order.contactPhone || "-"}</p></div><div className="border-t border-slate-100 pt-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ship to</p><p className="mt-1 text-slate-700">{order.deliveryAddressSnapshot || addressLine(order.shippingAddress)}</p></div><div className="border-t border-slate-100 pt-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Bill to</p><p className="mt-1 text-slate-700">{order.buyerAddress || addressLine(order.billingAddress)}</p></div></div></section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="mb-3 font-semibold text-slate-900">Payment summary</h3>
            <div className="space-y-2 text-sm text-slate-600">
              <SummaryRow label="Items" value={`${order.items?.length || 0} line${(order.items?.length || 0) === 1 ? "" : "s"} · ${order.totalQuantity ?? totalItems} piece${(order.totalQuantity ?? totalItems) === 1 ? "" : "s"}`} />
              <SummaryRow label="Subtotal" value={money(order.subtotalAmount, order.currency)} />
              <SummaryRow label="Discount" value={`−${money(order.discountAmount, order.currency)}`} />
              <SummaryRow label="Delivery charge" value={money(order.shippingFee, order.currency)} />
              <SummaryRow label="Tax (GST)" value={money(order.taxAmount, order.currency)} />
              <SummaryRow label="Total" value={money(order.totalAmount, order.currency)} strong />
            </div>
            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Payment gateway</p>
              <SummaryRow label="Gateway" value={GATEWAY_LABELS[order.payment?.gateway] || order.payment?.gateway || "No payment started"} />
              <SummaryRow label="Payment status" value={order.paymentStatus || "-"} />
              <SummaryRow label="Gateway payment ID" value={order.payment?.gatewayPaymentId || "-"} />
              <SummaryRow label={`${GATEWAY_LABELS[order.payment?.gateway] || "Gateway"} fee`} value={order.payment?.gatewayFee == null ? "Not reported yet" : money(order.payment.gatewayFee, order.currency)} muted={order.payment?.gatewayFee == null} />
              <SummaryRow label="Fee GST" value={order.payment?.gatewayFeeGst == null ? "-" : money(order.payment.gatewayFeeGst, order.currency)} />
              {order.payment?.gatewayFee != null && <SummaryRow label="Net after gateway fees" value={money(Number(order.totalAmount || 0) - Number(order.payment.gatewayFee || 0) - Number(order.payment.gatewayFeeGst || 0), order.currency)} strong />}
            </div>
            <div className="mt-4"><TaxBreakdown quote={order.taxBreakdown} /></div>
          </section>
          <form onSubmit={updateStatus} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-semibold text-slate-900">Update order</h3>{form.status === "RETURNED" && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">This returns all order items to saleable stock at their original purchase costs. Use only after receiving and inspecting the goods. Refunding alone does not add stock.</p>}<label className="block space-y-1 text-xs font-semibold text-slate-600">Order status<select value={form.status} onChange={event => setForm(previous => ({ ...previous, status: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800">{[...new Set([order.status, ...ADMIN_STATUS_OPTIONS])].filter(status => isSuperAdmin || !["REFUND_IN_PROCESS", "REFUNDED"].includes(status)).map(status => <option key={status} value={status}>{orderStatusLabel({ status, paymentStatus: order.paymentStatus })}</option>)}</select></label>{form.status === "SHIPPED" ? <label className="block space-y-1 text-xs font-semibold text-slate-600">Expected delivery<input type="date" required value={form.expectedDeliveryDate} onChange={event => setForm(previous => ({ ...previous, expectedDeliveryDate: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label> : null}{showShipment ? <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3"><legend className="px-1 text-xs font-semibold text-slate-600">Courier and AWB {shipmentRequired ? "(required to ship)" : "(optional)"}</legend>{customerCouriers ? <p className="text-xs text-slate-500">Customer chose {customerCouriers} at checkout.</p> : null}<label className="block space-y-1 text-xs font-semibold text-slate-600">Courier<select required={shipmentRequired} value={form.courier} onChange={event => setForm(previous => ({ ...previous, courier: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"><option value="">Select courier</option>{couriersForShippingMethod(order.shippingMethod).map(courier => <option key={courier.value} value={courier.value}>{courier.label}</option>)}</select></label><label className="block space-y-1 text-xs font-semibold text-slate-600">AWB number<input required={shipmentRequired || Boolean(form.courier)} value={form.awbNumber} onChange={event => setForm(previous => ({ ...previous, awbNumber: event.target.value }))} onBlur={() => setForm(previous => ({ ...previous, awbNumber: normalizeAwbNumber(previous.awbNumber) }))} maxLength={60} autoComplete="off" spellCheck={false} placeholder="For example, 1234567890" className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm" /></label>{selectedCourier ? <p className="break-all text-xs text-slate-600">Tracking link: <a href={selectedCourier.trackingUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-700 underline">{selectedCourier.trackingUrl}</a></p> : null}</fieldset> : null}{isSuperAdmin ? <label className="block space-y-1 text-xs font-semibold text-slate-600">Payment status<select value={form.paymentStatus} onChange={event => setForm(previous => ({ ...previous, paymentStatus: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800">{PAYMENT_STATUSES.map(status => <option key={status}>{status}</option>)}</select></label> : null}<label className="block space-y-1 text-xs font-semibold text-slate-600">Location<input value={form.location} onChange={event => setForm(previous => ({ ...previous, location: event.target.value }))} placeholder="For example, Chennai hub" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label><label className="block space-y-1 text-xs font-semibold text-slate-600">Update note<input required={form.status === "RETURNED"} value={form.note} onChange={event => setForm(previous => ({ ...previous, note: event.target.value }))} placeholder="Add a short update" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label><button disabled={saving} className="h-10 w-full rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : "Save order update"}</button></form>
          {isSuperAdmin ? <section className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="mb-3 font-semibold text-slate-900">Payment attempts</h3>{(paymentDetails?.attempts || []).length ? <div className="space-y-3">{paymentDetails.attempts.map(attempt => <div key={attempt.paymentTransactionId} className="rounded-xl bg-slate-50 p-3 text-sm"><p className="font-semibold">Attempt {attempt.attemptNumber} · {attempt.status}</p><p className="mt-1 text-slate-600">{money(attempt.amount, attempt.currency)} · {dateTime(attempt.createdDt)}</p></div>)}</div> : <p className="text-sm text-slate-500">No payment attempts yet.</p>}</section> : null}
        </div>
      </div>
    </div> : null}
  </AdminConsoleLayout>;
};

export default AdminOrderDetailView;
