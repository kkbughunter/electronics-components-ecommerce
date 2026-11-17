import OrderProgress from "./OrderProgress";
import { orderStatusLabel } from "../utils/orderProgress";

const formatDate = value => {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleString("en-IN");
};

export default function OrderTrackingTimeline({ currentStatus = "", paymentStatus = "", expectedDeliveryDate = null, trackingEvents = [], trackingId = "", className = "" }) {
  const order = { status: currentStatus, paymentStatus };
  return <section className={`rounded-2xl border border-blue-100 bg-white p-4 ${className}`}>
    <div className="mb-5 flex flex-wrap justify-between gap-2"><p className="text-sm font-semibold">{orderStatusLabel(order)}</p>{trackingId && <p className="text-xs text-slate-500">Tracking ID {trackingId}</p>}</div>
    <OrderProgress order={order} />
    {expectedDeliveryDate && <p className="mt-5 text-xs text-slate-600">Expected delivery: {new Date(`${expectedDeliveryDate}T00:00:00`).toLocaleDateString("en-IN")}</p>}
    {trackingEvents.length > 0 && <ol className="mt-5 space-y-3 border-l border-slate-200 pl-4">{[...trackingEvents].sort((a, b) => new Date(b.eventTime) - new Date(a.eventTime)).map((event, index) => <li key={event.trackingEventId || index} className="text-xs"><p className="font-semibold text-slate-700">{event.status === "PLACED" ? "Order placed" : orderStatusLabel({ status: event.status })}</p><p className="mt-1 text-slate-500">{formatDate(event.eventTime)}{event.location ? ` - ${event.location}` : ""}</p>{event.note && <p className="mt-1 text-slate-500">{event.note}</p>}</li>)}</ol>}
  </section>;
}
