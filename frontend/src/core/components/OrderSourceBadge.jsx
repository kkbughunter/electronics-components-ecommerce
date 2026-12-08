export default function OrderSourceBadge({ source }) {
  const offline = source === "BACKOFFICE";
  const label = offline ? "Offline" : !source || source === "ONLINE" ? "Online" : "Unknown source";
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${offline ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"}`}>{label}</span>;
}
