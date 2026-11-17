import TaxBreakdown from "../../backoffice/TaxBreakdown";
import BillDownloadButton from "../../backoffice/BillDownloadButton";
import { useEffect, useMemo, useState } from "react";
import orderApi from "../../../core/api/orderApi";
import { Link } from "react-router-dom";
import ProductImage from "../components/ProductImage";
import StoreIcon from "../components/StoreIcon";
import productApi from "../../../core/api/productApi";
import getApiErrorMessage from "../../../core/utils/apiError";
import StoreFooter from "../components/StoreFooter";
import ClientTopNav from "../components/ClientTopNav";
import OrderPaymentActions from "../components/OrderPaymentActions";

const FLOW_STEPS = ["Paid", "Confirmed", "Packed", "Shipped", "Shipped by Villpo"];

const getProgressIndex = (order) => {
  if (order?.status === "DELIVERED") return 4;
  if (["SHIPPED", "OUT_FOR_DELIVERY"].includes(order?.status)) return 3;
  if (order?.status === "PACKED") return 2;
  if (["CONFIRMED", "PLACED"].includes(order?.status)) return 1;
  return order?.paymentStatus === "PAID" ? 0 : -1;
};

const OrderProgress = ({ order, compact = false }) => {
  const activeIndex = getProgressIndex(order);
  const cancelled = ["CANCELLED", "FAILED", "RETURNED", "REFUNDED"].includes(order?.status);
  return (
    <div className={`store-order-progress ${compact ? "is-compact" : ""} ${cancelled ? "is-cancelled" : ""}`} aria-label={`Order progress: ${order?.status || "Pending"}`}>
      <div className="store-order-progress-track" aria-hidden="true">
        <span className="store-order-progress-fill" style={{ "--progress": `${Math.max(0, activeIndex) * 25}%` }} />
        {activeIndex >= 0 && !cancelled ? <span className="store-order-parcel" style={{ "--parcel-position": `${activeIndex * 25}%` }} aria-hidden="true">📦</span> : null}
      </div>
      <div className="store-order-progress-labels">
        {FLOW_STEPS.map((label, index) => (
          <span key={label} className={index <= activeIndex && !cancelled ? "is-reached" : ""}>{label}</span>
        ))}
      </div>
    </div>
  );
};

const formatMoney = (value, currency = "INR") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const formatDateTime = (value) => {
  if (!value) {
    return "-";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDate = (value) => {
  if (!value) {
    return "-";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatCustomerName = (order) => {
  const name = [order?.customerFirstName, order?.customerLastName]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ");
  return name || "-";
};

const formatAddressLine = (address) => {
  if (!address) {
    return "-";
  }
  const parts = [
    address?.line1,
    address?.line2,
    address?.landmark,
    address?.city,
    address?.district,
    address?.state,
    address?.country,
    address?.postalCode,
  ]
    .map((part) => String(part || "").trim())
    .filter(Boolean);
  return parts.length ? parts.join(", ") : "-";
};

const ClientOrdersView = () => {
  const [productImages, setProductImages] = useState({});
  const [orders, setOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [tracking, setTracking] = useState([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [error, setError] = useState("");

  const selectedOrderSummary = useMemo(
    () => orders.find((order) => order.orderId === selectedOrderId) || null,
    [orders, selectedOrderId],
  );

  const orderStatus =
    selectedOrder?.status || selectedOrderSummary?.status || "";

  const loadOrders = async () => {
    setIsLoadingList(true);
    setError("");
    try {
      const response = await orderApi.getMyOrders();
      const list = Array.isArray(response?.data?.data)
        ? response.data.data
        : [];
      setOrders(list);
      if (!list.length) {
        setSelectedOrderId(null);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load your orders."));
    } finally {
      setIsLoadingList(false);
    }
  };

  const loadOrderDetails = async (orderId) => {
    if (!orderId) {
      setSelectedOrder(null);
      setTracking([]);
      return;
    }
    setIsLoadingDetails(true);
    setError("");
    try {
      const [detailResponse, trackingResponse] = await Promise.all([
        orderApi.getOrderDetails(orderId),
        orderApi.getOrderTracking(orderId),
      ]);
      setSelectedOrder(detailResponse?.data?.data || null);
      setTracking(
        Array.isArray(trackingResponse?.data?.data)
          ? trackingResponse.data.data
          : [],
      );
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load order details."));
    } finally {
      setIsLoadingDetails(false);
    }
  };

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadOrderDetails(selectedOrderId);
  }, [selectedOrderId]);

  useEffect(() => {
    let active = true;
    const ids = [
      ...new Set(
        (selectedOrder?.items || [])
          .map((item) => item.productId)
          .filter(Boolean),
      ),
    ];
    Promise.allSettled(
      ids.map(async (id) => {
        const response = await productApi.getProductDetails(id);
        const data = response?.data?.data;
        const ready = data?.images?.find(
          (image) => image.processingStatus === "READY",
        );
        return [
          id,
          data?.mediumImageUrl ||
            data?.thumbnailUrl ||
            ready?.mediumUrl ||
            ready?.thumbnailUrl ||
            ready?.largeUrl,
        ];
      }),
    ).then((results) => {
      if (active)
        setProductImages(
          Object.fromEntries(
            results
              .filter((result) => result.status === "fulfilled")
              .map((result) => result.value),
          ),
        );
    });
    return () => {
      active = false;
    };
  }, [selectedOrder]);

  return (
    <main className="storefront flex min-h-screen flex-col">
      <ClientTopNav title="My Orders" />

      <section
        id="main-content"
        tabIndex="-1"
        className="store-container store-page-content"
      >
        {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

        {selectedOrderId ? (
          <article className="rounded-2xl border border-[#e2e8f0] bg-white p-3 sm:p-4">
            {!selectedOrderId ? null : isLoadingDetails ? (
              <p className="text-sm text-slate-500">Loading order details...</p>
            ) : (
              <div className="space-y-4">
                <section className="flex flex-wrap items-end justify-between gap-3"><div><h3 className="text-xl font-bold text-[#111827] sm:text-2xl">{selectedOrder?.orderNumber || selectedOrderSummary?.orderNumber}</h3><p className="text-xs text-[#64748b]">Placed {formatDate(selectedOrder?.createdDt)}</p></div></section>
                <section className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4"><div className="mb-3 flex items-center justify-between gap-3"><div><h4 className="text-sm font-semibold text-[#111827]">Order progress</h4><p className="text-xs text-[#64748b]">{String(orderStatus || "Pending").replaceAll("_", " ")}</p></div></div><OrderProgress order={selectedOrder || selectedOrderSummary} /></section>
                <section className="grid gap-4 xl:grid-cols-[2fr_1fr]">
                  <BillDownloadButton orderId={selectedOrder?.orderId} /><TaxBreakdown quote={selectedOrder?.taxBreakdown} />
                  <article className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3"><h4 className="mb-2 text-sm font-semibold text-[#111827]">Payment</h4><div className="space-y-1 text-sm text-[#334155]"><p className="flex justify-between"><span>Subtotal</span><span>{formatMoney(selectedOrder?.subtotalAmount, selectedOrder?.currency || "INR")}</span></p><p className="flex justify-between"><span>Discount</span><span>-{formatMoney(selectedOrder?.discountAmount, selectedOrder?.currency || "INR")}</span></p><p className="flex justify-between"><span>Shipping Cost</span><span>{formatMoney(selectedOrder?.shippingFee, selectedOrder?.currency || "INR")}</span></p><p className="flex justify-between"><span>Tax (GST)</span><span>{formatMoney(selectedOrder?.taxAmount, selectedOrder?.currency || "INR")}</span></p><p className="mt-2 flex justify-between border-t border-[#dbe2ea] pt-2 font-semibold text-[#111827]"><span>Total</span><span>{formatMoney(selectedOrder?.totalAmount, selectedOrder?.currency || "INR")}</span></p></div></article>
                </section>
                {selectedOrder && <OrderPaymentActions key={selectedOrder.orderId} order={selectedOrder} onUpdated={async () => { const response = await orderApi.getOrderDetails(selectedOrder.orderId); setSelectedOrder(response?.data?.data || null); await loadOrders(); }} />}
                <section className="grid gap-4 xl:grid-cols-[2fr_1fr]"><article className="rounded-xl border border-[#e2e8f0] bg-white p-3"><h4 className="mb-2 text-sm font-semibold text-[#111827]">Products in this order</h4><div className="store-order-products">{(selectedOrder?.items || []).map((item) => <div className="store-order-product" key={item.orderItemId}><Link to={`/products/${item.productId}`} className="store-cart-picture" aria-label={`View ${item.productName}`}><ProductImage src={productImages[item.productId]} alt={item.productName} /></Link><div><Link to={`/products/${item.productId}`}><h5>{item.productName}</h5></Link><p>Qty {item.quantity} · {formatMoney(item.unitPrice, selectedOrder?.currency || "INR")}</p></div><strong>{formatMoney(item.lineTotal, selectedOrder?.currency || "INR")}</strong></div>)}</div></article><article className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3"><h4 className="mb-2 text-sm font-semibold text-[#111827]">Delivery details</h4><div className="space-y-3 text-sm text-[#334155]"><div><p className="font-semibold text-[#1f2937]">Name</p><p>{formatCustomerName(selectedOrder)}</p><p>{selectedOrder?.userEmail || "-"}</p><p>{selectedOrder?.contactPhone || "-"}</p></div><div><p className="font-semibold text-[#1f2937]">Shipping Address</p><p>{formatAddressLine(selectedOrder?.shippingAddress)}</p></div><div><p className="font-semibold text-[#1f2937]">Billing Address</p><p>{formatAddressLine(selectedOrder?.billingAddress)}</p></div></div></article></section>
                <section className="rounded-xl border border-[#e2e8f0] bg-white p-3"><h4 className="text-sm font-semibold text-[#111827]">Timeline</h4><p className="mb-2 text-xs text-[#64748b]">Track shipment progress</p><div className="overflow-x-auto rounded-lg border border-[#e7edf4]"><table className="min-w-full border-collapse"><thead><tr className="border-b border-[#e7edf4] bg-[#f8fafc] text-left text-xs uppercase tracking-[0.06em] text-[#64748b]"><th className="px-3 py-2">Status</th><th className="px-3 py-2">Note</th><th className="px-3 py-2">Location</th><th className="px-3 py-2">Event Time</th></tr></thead><tbody>{tracking.length ? tracking.map((event) => <tr key={event.trackingEventId} className="border-b border-[#eef2f7] text-sm text-[#334155]"><td className="px-3 py-2 font-medium text-[#111827]">{event.status || "-"}</td><td className="px-3 py-2">{event.note || "-"}</td><td className="px-3 py-2">{event.location || "-"}</td><td className="px-3 py-2">{formatDateTime(event.eventTime)}</td></tr>) : <tr><td colSpan={4} className="px-3 py-4 text-center text-sm text-[#64748b]">No timeline events yet.</td></tr>}</tbody></table></div></section>
              </div>
            )}
          </article>
        ) : (
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold text-[#111827]">Order history</h2><button type="button" onClick={loadOrders} className="h-8 rounded-md border border-[#d5dde7] px-3 text-xs font-semibold text-[#334155]">Refresh</button></div>
          {isLoadingList ? <p className="text-sm text-slate-500">Loading orders...</p> : orders.length ? (
            <div className="overflow-x-auto"><table className="store-orders-table"><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Total</th><th>Progress</th><th>Actions</th></tr></thead><tbody>{orders.map((order) => <tr key={order.orderId}><td className="font-semibold">{order.orderNumber}</td><td>{formatDate(order.createdDt)}</td><td><span className={`store-order-status ${order.status === "DELIVERED" ? "is-delivered" : ""}`}>{String(order.status || "Pending").replaceAll("_", " ")}</span></td><td className="font-semibold">{formatMoney(order.totalAmount, order.currency)}</td><td className="store-orders-progress-cell"><OrderProgress order={order} compact /></td><td><button type="button" onClick={() => setSelectedOrderId(order.orderId)} className="store-button store-button-secondary">View</button></td></tr>)}</tbody></table></div>
          ) : <div className="store-empty"><StoreIcon name="box"/><h3>Your first build awaits</h3><p>Your orders will appear here.</p><Link to="/client#products" className="store-button">Shop components</Link></div>}
        </div>
        )}


      </section>
      <StoreFooter />
    </main>
  );
};

export default ClientOrdersView;
