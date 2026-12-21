import OrderProgress from "../../../core/components/OrderProgress";
import { orderStatusLabel } from "../../../core/utils/orderProgress";
import { getUserRoles } from "../../../core/auth/session";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import orderApi from "../../../core/api/orderApi";
import getApiErrorMessage from "../../../core/utils/apiError";
import AdminConsoleLayout from "../components/AdminConsoleLayout";
import OrderSourceBadge from "../../../core/components/OrderSourceBadge";

const ORDER_STATUSES = [
  "ALL",
  "PLACED",
  "CONFIRMED",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUND_IN_PROCESS",
  "REFUNDED",
];

const PAYMENT_STATUSES = ["ALL", "PENDING", "PAID", "FAILED", "REFUNDED"];
const DATE_RANGE_OPTIONS = [
  { value: "ALL", label: "All Time" },
  { value: "7", label: "Last 7 Days" },
  { value: "14", label: "Last 14 Days" },
  { value: "30", label: "Last 30 Days" },
];

const TopBarIcon = ({ path }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
    <path d={path} />
  </svg>
);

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

const formatCustomerName = (order) => {
  const name = [order?.customerFirstName, order?.customerLastName]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ");
  return name || "-";
};

const getOrderStatusBadgeClass = (status) => {
  switch (status) {
    case "DELIVERED":
      return "bg-emerald-100 text-emerald-700";
    case "CANCELLED":
    case "RETURNED":
      return "bg-rose-100 text-rose-700";
    case "SHIPPED":
    case "OUT_FOR_DELIVERY":
      return "bg-sky-100 text-sky-700";
    case "PACKED":
    case "CONFIRMED":
      return "bg-indigo-100 text-indigo-700";
    default:
      return "bg-slate-100 text-slate-700";
  }
};

const getPaymentStatusBadgeClass = (status) => {
  switch (status) {
    case "PAID":
    case "SUCCESS":
      return "bg-emerald-100 text-emerald-700";
    case "FAILED":
      return "bg-rose-100 text-rose-700";
    case "REFUNDED":
      return "bg-violet-100 text-violet-700";
    default:
      return "bg-amber-100 text-amber-700";
  }
};

const isWithinDays = (value, dayRange) => {
  if (dayRange === "ALL") {
    return true;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  const days = Number(dayRange);
  if (!Number.isFinite(days) || days <= 0) {
    return true;
  }
  const now = new Date();
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - days);
  return parsed >= cutoff;
};

const AdminOrdersView = () => {
  const isSuperAdmin = getUserRoles().includes("SUPER_ADMIN");
  const navigate = useNavigate();
  const [ordersPage, setOrdersPage] = useState({
    content: [],
    page: 0,
    size: 20,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  });
  const [orderSearch, setOrderSearch] = useState("");
  const [orderSource, setOrderSource] = useState("");
  const requestId = useRef(0);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [error, setError] = useState("");
  const [selectedOrderIds, setSelectedOrderIds] = useState([]);
  const [isPrintingLabels, setIsPrintingLabels] = useState(false);
  const [labelError, setLabelError] = useState("");
  const [filters, setFilters] = useState({
    orderStatus: "ALL",
    paymentStatus: "ALL",
    dateRange: "ALL",
  });
  const filteredOrders = useMemo(() => {
    const query = orderSearch.trim().toLowerCase();
    return (ordersPage.content || []).filter((item) => {
      const orderStatusPass = filters.orderStatus === "ALL" || item?.status === filters.orderStatus;
      const paymentStatusPass = filters.paymentStatus === "ALL" || item?.paymentStatus === filters.paymentStatus;
      const datePass = isWithinDays(item?.createdDt, filters.dateRange);
      const text = [
        item?.orderNumber,
        item?.customerFirstName,
        item?.customerLastName,
        item?.customerEmail,
        item?.orderId,
        item?.awbNumber,
      ]
        .map((value) => String(value || "").toLowerCase())
        .join(" ");
      const searchPass = !query || text.includes(query);
      return orderStatusPass && paymentStatusPass && datePass && searchPass;
    });
  }, [filters.dateRange, filters.orderStatus, filters.paymentStatus, orderSearch, ordersPage.content]);

  const visibleOrderIds = filteredOrders.map((order) => order.orderId);
  const allVisibleSelected = visibleOrderIds.length > 0 && visibleOrderIds.every((id) => selectedOrderIds.includes(id));

  const toggleOrderSelected = (orderId) => {
    setSelectedOrderIds((prev) => (prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]));
  };

  const toggleAllVisibleSelected = () => {
    setSelectedOrderIds((prev) => (allVisibleSelected
      ? prev.filter((id) => !visibleOrderIds.includes(id))
      : [...new Set([...prev, ...visibleOrderIds])]));
  };

  const printShippingLabels = async () => {
    if (!selectedOrderIds.length || isPrintingLabels) return;
    setIsPrintingLabels(true);
    setLabelError("");
    try {
      await orderApi.downloadShippingLabels(selectedOrderIds);
    } catch (err) {
      setLabelError(getApiErrorMessage(err, "Unable to generate shipping labels."));
    } finally {
      setIsPrintingLabels(false);
    }
  };

  const loadAdminOrders = async (page = ordersPage.page, size = ordersPage.size) => {
    const id = ++requestId.current;
    setIsLoadingOrders(true);
    setError("");
    try {
      const response = await orderApi.getAdminOrders({ page, size, source: orderSource });
      if (id !== requestId.current) return;
      const payload = response?.data?.data || {};
      const content = Array.isArray(payload.content) ? payload.content : [];
      setOrdersPage({
        content,
        page: Number(payload.page || 0),
        size: Number(payload.size || 20),
        totalElements: Number(payload.totalElements || 0),
        totalPages: Number(payload.totalPages || 0),
        first: Boolean(payload.first),
        last: Boolean(payload.last),
      });

    } catch (err) {
      if (id !== requestId.current) return;
      setError(getApiErrorMessage(err, "Unable to load admin orders."));
    } finally {
      if (id === requestId.current) setIsLoadingOrders(false);
    }
  };

  useEffect(() => {
    loadAdminOrders(0, 20);
    return () => { requestId.current += 1; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderSource]);

  const openOrderDetails = (orderId) => {
    navigate(`${isSuperAdmin ? "/superadmin" : "/admin"}/orders/${orderId}`);
  };

  return (
    <AdminConsoleLayout
      activeNav="orders"
      title="Orders"
      subtitle="Review, track, and manage customer orders."
      searchValue={orderSearch}
      onSearchChange={setOrderSearch}
      searchPlaceholder="Search order id, customer, email, AWB..."
      topActions={
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => navigate(`${isSuperAdmin ? "/superadmin" : "/admin"}/sales/new`)} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Create offline order</button>
          <button
            type="button"
            onClick={() => loadAdminOrders(ordersPage.page, ordersPage.size)}
            title="Refresh Orders"
            aria-label="Refresh Orders"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#d8dde6] bg-white text-[#334155]"
          >
            <TopBarIcon path="M17.65 6.35A7.95 7.95 0 0 0 12 4V1L7 6l5 5V7a5 5 0 1 1-4.9 6h-2.02A7 7 0 1 0 17.65 6.35z" />
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <section className="rounded-2xl border border-[#e2e6ee] bg-white p-3">
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Order source" value={orderSource} onChange={event => setOrderSource(event.target.value)} className="h-9 w-full rounded-lg border border-[#d8dde6] bg-white px-3 text-xs font-semibold text-[#334155] sm:w-auto">
              <option value="">Online &amp; offline orders</option><option value="ONLINE">Online orders</option><option value="BACKOFFICE">Offline orders</option>
            </select>
            <select
              value={filters.orderStatus}
              onChange={(event) => setFilters((prev) => ({ ...prev, orderStatus: event.target.value }))}
              className="h-9 w-full rounded-lg border border-[#d8dde6] bg-white px-3 text-xs font-semibold text-[#334155] sm:w-auto"
            >
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status === "ALL" ? "All Order Statuses" : status === "PLACED" ? "Placed / Paid" : orderStatusLabel({ status })}
                </option>
              ))}
            </select>
            <select
              value={filters.paymentStatus}
              onChange={(event) => setFilters((prev) => ({ ...prev, paymentStatus: event.target.value }))}
              className="h-9 w-full rounded-lg border border-[#d8dde6] bg-white px-3 text-xs font-semibold text-[#334155] sm:w-auto"
            >
              {PAYMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status === "ALL" ? "All Payment Statuses" : status}
                </option>
              ))}
            </select>
            <select
              value={filters.dateRange}
              onChange={(event) => setFilters((prev) => ({ ...prev, dateRange: event.target.value }))}
              className="h-9 w-full rounded-lg border border-[#d8dde6] bg-white px-3 text-xs font-semibold text-[#334155] sm:w-auto"
            >
              {DATE_RANGE_OPTIONS.map((range) => (
                <option key={range.value} value={range.value}>
                  {range.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => { setFilters({ orderStatus: "ALL", paymentStatus: "ALL", dateRange: "ALL" }); setOrderSource(""); }}
              className="h-9 rounded-lg border border-[#d8dde6] bg-[#f8fafc] px-3 text-xs font-semibold text-[#334155]"
            >
              Clear Filters
            </button>
          </div>
        </section>

        <article className="rounded-2xl border border-[#e2e6ee] bg-white">
          <div className="flex items-center justify-between border-b border-[#edf0f3] px-4 py-3">
            <h2 className="text-sm font-semibold uppercase tracking-[0.08em] text-[#475569]">Orders Table</h2>
            <div className="flex flex-wrap items-center justify-end gap-3">
              <p className="text-xs text-[#94a3b8]">
                Showing {filteredOrders.length} of {ordersPage.totalElements}
              </p>
              {selectedOrderIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedOrderIds([])}
                  className="text-xs font-semibold text-[#64748b] underline"
                >
                  Clear selection
                </button>
              )}
              <button
                type="button"
                onClick={printShippingLabels}
                disabled={!selectedOrderIds.length || isPrintingLabels}
                className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white disabled:opacity-50"
              >
                {isPrintingLabels ? "Generating labels..." : `Print shipping labels (${selectedOrderIds.length})`}
              </button>
            </div>
          </div>
          {labelError ? <p role="alert" className="border-b border-[#edf0f3] px-4 py-2 text-xs text-red-600">{labelError}</p> : null}

          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse">
              <thead>
                <tr className="border-b border-[#edf0f3] text-left text-xs uppercase tracking-[0.08em] text-[#94a3b8]">
                  <th className="px-4 py-2">
                    <input
                      type="checkbox"
                      aria-label="Select all orders on this view"
                      checked={allVisibleSelected}
                      disabled={!visibleOrderIds.length}
                      onChange={toggleAllVisibleSelected}
                    />
                  </th>
                  <th className="px-4 py-2">Order ID</th>
                  <th className="px-4 py-2">Source</th>
                  <th className="px-4 py-2">Total</th>
                  <th className="px-4 py-2">Order Status</th>
                  <th className="px-4 py-2">Payment</th>
                  <th className="px-4 py-2">Customer</th>
                  <th className="px-4 py-2">Order Date</th>
                  <th className="px-4 py-2">Progress</th>
                  <th className="px-4 py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {isLoadingOrders ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-sm text-[#64748b]">
                      Loading orders...
                    </td>
                  </tr>
                ) : filteredOrders.length ? (
                  filteredOrders.map((order) => (
                    <tr
                      key={order.orderId}
                      className="border-b border-[#f1f5f9] text-sm text-[#334155] hover:bg-[#f8fafc]"
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select order ${order.orderNumber}`}
                          checked={selectedOrderIds.includes(order.orderId)}
                          onChange={() => toggleOrderSelected(order.orderId)}
                        />
                      </td>
                      <td className="px-4 py-3"><p className="font-semibold text-[#111827]">{order.orderNumber}</p>{order.awbNumber ? <p className="whitespace-nowrap text-xs text-[#64748b]">{order.courierName} · AWB <span className="font-mono">{order.awbNumber}</span></p> : null}</td>
                      <td className="px-4 py-3"><OrderSourceBadge source={order.source} /></td>
                      <td className="px-4 py-3">{formatMoney(order.totalAmount, order.currency)}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${getOrderStatusBadgeClass(order.status)}`}>
                          {orderStatusLabel(order)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${getPaymentStatusBadgeClass(order.paymentStatus)}`}>
                          {order.paymentStatus || "-"}
                        </span>
                      </td>
                      <td className="px-4 py-3">{formatCustomerName(order)}</td>
                      <td className="px-4 py-3">{formatDateTime(order.createdDt)}</td>
                      <td className="px-4 py-3"><OrderProgress order={order} compact /></td>
                      <td className="px-4 py-3"><button type="button" onClick={() => openOrderDetails(order.orderId)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">View</button></td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-sm text-[#64748b]">
                      No matching orders found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#edf0f3] px-4 py-3">
            <button
              type="button"
              disabled={ordersPage.first}
              onClick={() => loadAdminOrders(Math.max(ordersPage.page - 1, 0), ordersPage.size)}
              className="h-8 rounded-lg border border-[#d8dde6] px-2 text-xs font-semibold text-[#334155] disabled:opacity-50"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={ordersPage.last}
              onClick={() => loadAdminOrders(ordersPage.page + 1, ordersPage.size)}
              className="h-8 rounded-lg border border-[#d8dde6] px-2 text-xs font-semibold text-[#334155] disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </article>
      </div>


    </AdminConsoleLayout>
  );
};

export default AdminOrdersView;
