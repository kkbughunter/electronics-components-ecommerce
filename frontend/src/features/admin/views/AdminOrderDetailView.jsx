import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getUserRoles } from "../../../core/auth/session";
import orderApi from "../../../core/api/orderApi";
import paymentApi from "../../../core/api/paymentApi";
import OrderTrackingTimeline from "../../../core/components/OrderTrackingTimeline";
import getApiErrorMessage from "../../../core/utils/apiError";
import BillDownloadButton from "../../backoffice/BillDownloadButton";
import TaxBreakdown from "../../backoffice/TaxBreakdown";
import AdminConsoleLayout from "../components/AdminConsoleLayout";

const ORDER_STEPS = ["Paid", "Confirmed", "Packed", "Shipped", "Shipped by Villpo"];
const ADMIN_STATUS_OPTIONS = ["CONFIRMED", "PACKED", "SHIPPED", "CANCELLED", "REFUND_IN_PROCESS", "REFUNDED"];
const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"];

const money = (value, currency = "INR") => new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value || 0));
const dateTime = (value) => {
  if (!value) return "-";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};
const addressLine = (address) => [address?.line1, address?.line2, address?.landmark, address?.city, address?.district, address?.state, address?.country, address?.postalCode].map(value => String(value || "").trim()).filter(Boolean).join(", ") || "-";
const stepIndex = order => order?.status === "DELIVERED" ? 4 : ["SHIPPED", "OUT_FOR_DELIVERY"].includes(order?.status) ? 3 : order?.status === "PACKED" ? 2 : ["CONFIRMED", "PLACED"].includes(order?.status) ? 1 : order?.paymentStatus === "PAID" ? 0 : -1;

const Progress = ({ order }) => {
  const current = stepIndex(order);
  const canceled = ["CANCELLED", "FAILED", "RETURNED", "REFUNDED"].includes(order?.status);
  return <div className="space-y-3" aria-label={`Order progress: ${order?.status || "Pending"}`}>
    <div className="relative mx-3 h-1 rounded-full bg-slate-200"><span className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500" style={{ width: `${Math.max(0, current) * 25}%` }} />{current >= 0 && !canceled ? <span className="absolute top-1/2 grid h-7 w-7 -translate-y-1/2 -translate-x-1/2 place-items-center rounded-full border-2 border-white bg-blue-600 text-sm shadow" style={{ left: `${current * 25}%` }} aria-hidden="true">{String.fromCodePoint(0x1F4E6)}</span> : null}</div>
    <div className="flex justify-between gap-2 text-[10px] font-semibold text-slate-500 sm:text-xs">{ORDER_STEPS.map((label, index) => <span key={label} className={`${index <= current && !canceled ? "text-blue-700" : ""} ${index === 4 && order?.status === "DELIVERED" ? "!text-emerald-700" : ""}`}>{label}</span>)}</div>
  </div>;
};

const AdminOrderDetailView = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const isSuperAdmin = getUserRoles().includes("SUPER_ADMIN");
  const prefix = isSuperAdmin ? "/superadmin" : "/admin";
  const [order, setOrder] = useState(null);
  const [paymentDetails, setPaymentDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({ status: "PLACED", paymentStatus: "PENDING", expectedDeliveryDate: "", location: "", note: "" });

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
      if (data) setForm(previous => ({ ...previous, status: data.status || "PLACED", paymentStatus: data.paymentStatus || "PENDING", expectedDeliveryDate: data.expectedDeliveryDate || "" }));
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load order details."));
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, orderId]);

  useEffect(() => { loadOrder(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [loadOrder]);

  const totalItems = useMemo(() => (order?.items || []).reduce((total, item) => total + Number(item.quantity || 0), 0), [order?.items]);

  const updateStatus = async (event) => {
    event.preventDefault();
    if (!orderId) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await orderApi.updateAdminOrderStatus(orderId, {
        status: form.status,
        ...(isSuperAdmin ? { paymentStatus: form.paymentStatus } : {}),
        expectedDeliveryDate: form.status === "SHIPPED" ? form.expectedDeliveryDate || null : null,
        location: form.location.trim() || null,
        note: form.note.trim() || null,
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
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Order placed {dateTime(order.createdDt)}</p><h2 className="mt-1 text-xl font-bold text-slate-900">{order.orderNumber}</h2><p className="mt-1 text-sm text-slate-600">{totalItems} items · {money(order.totalAmount, order.currency)}</p></div><div className="flex flex-wrap gap-2"><BillDownloadButton orderId={order.orderId} /><button type="button" onClick={() => navigate(`${prefix}/invoices?orderId=${order.orderId}`)} className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700">View invoice</button></div></div>
        <div className="mt-7"><Progress order={order} /></div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,.8fr)]">
        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-100 px-5 py-4"><h3 className="font-semibold text-slate-900">Items in this order</h3></div><div className="overflow-x-auto"><table className="min-w-full"><thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Component</th><th className="px-5 py-3">Qty</th><th className="px-5 py-3">Unit price</th><th className="px-5 py-3">Total</th></tr></thead><tbody>{(order.items || []).map(item => <tr key={item.orderItemId} className="border-t border-slate-100 text-sm"><td className="px-5 py-3 font-medium text-slate-800">{item.productName}</td><td className="px-5 py-3">{item.quantity}</td><td className="px-5 py-3">{money(item.unitPrice, order.currency)}</td><td className="px-5 py-3 font-semibold">{money(item.lineTotal, order.currency)}</td></tr>)}</tbody></table></div></section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="mb-4 font-semibold text-slate-900">Shipment timeline</h3><OrderTrackingTimeline currentStatus={order.status} paymentStatus={order.paymentStatus} expectedDeliveryDate={order.expectedDeliveryDate} trackingEvents={order.tracking || []} trackingId={order.orderNumber || ""} /></section>
        </div>
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="mb-4 font-semibold text-slate-900">Customer and delivery</h3><div className="space-y-4 text-sm"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Customer</p><p className="mt-1 font-semibold text-slate-900">{[order.customerFirstName, order.customerLastName].filter(Boolean).join(" ") || "-"}</p><p className="text-slate-600">{order.userEmail || "-"}</p><p className="text-slate-600">{order.contactPhone || "-"}</p></div><div className="border-t border-slate-100 pt-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ship to</p><p className="mt-1 text-slate-700">{addressLine(order.shippingAddress)}</p></div><div className="border-t border-slate-100 pt-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Bill to</p><p className="mt-1 text-slate-700">{addressLine(order.billingAddress)}</p></div></div></section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="mb-3 font-semibold text-slate-900">Payment summary</h3><div className="space-y-2 text-sm text-slate-600"><p className="flex justify-between"><span>Subtotal</span><span>{money(order.subtotalAmount, order.currency)}</span></p><p className="flex justify-between"><span>Discount</span><span>−{money(order.discountAmount, order.currency)}</span></p><p className="flex justify-between"><span>Shipping</span><span>{money(order.shippingFee, order.currency)}</span></p><p className="flex justify-between"><span>Tax</span><span>{money(order.taxAmount, order.currency)}</span></p><p className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold text-slate-900"><span>Total</span><span>{money(order.totalAmount, order.currency)}</span></p></div><div className="mt-4"><TaxBreakdown quote={order.taxBreakdown} /></div></section>
          <form onSubmit={updateStatus} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"><h3 className="font-semibold text-slate-900">Update order</h3><label className="block space-y-1 text-xs font-semibold text-slate-600">Order status<select value={form.status} onChange={event => setForm(previous => ({ ...previous, status: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800">{ADMIN_STATUS_OPTIONS.filter(status => isSuperAdmin || !["REFUND_IN_PROCESS", "REFUNDED"].includes(status)).map(status => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label>{form.status === "SHIPPED" ? <label className="block space-y-1 text-xs font-semibold text-slate-600">Expected delivery<input type="date" required value={form.expectedDeliveryDate} onChange={event => setForm(previous => ({ ...previous, expectedDeliveryDate: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label> : null}{isSuperAdmin ? <label className="block space-y-1 text-xs font-semibold text-slate-600">Payment status<select value={form.paymentStatus} onChange={event => setForm(previous => ({ ...previous, paymentStatus: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800">{PAYMENT_STATUSES.map(status => <option key={status}>{status}</option>)}</select></label> : null}<label className="block space-y-1 text-xs font-semibold text-slate-600">Location<input value={form.location} onChange={event => setForm(previous => ({ ...previous, location: event.target.value }))} placeholder="For example, Chennai hub" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label><label className="block space-y-1 text-xs font-semibold text-slate-600">Update note<input value={form.note} onChange={event => setForm(previous => ({ ...previous, note: event.target.value }))} placeholder="Add a short update" className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm" /></label><button disabled={saving} className="h-10 w-full rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : "Save order update"}</button></form>
          {isSuperAdmin ? <section className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="mb-3 font-semibold text-slate-900">Payment attempts</h3>{(paymentDetails?.attempts || []).length ? <div className="space-y-3">{paymentDetails.attempts.map(attempt => <div key={attempt.paymentTransactionId} className="rounded-xl bg-slate-50 p-3 text-sm"><p className="font-semibold">Attempt {attempt.attemptNumber} · {attempt.status}</p><p className="mt-1 text-slate-600">{money(attempt.amount, attempt.currency)} · {dateTime(attempt.createdDt)}</p></div>)}</div> : <p className="text-sm text-slate-500">No payment attempts yet.</p>}</section> : null}
        </div>
      </div>
    </div> : null}
  </AdminConsoleLayout>;
};

export default AdminOrderDetailView;
