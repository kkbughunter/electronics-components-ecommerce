import { getOrderProgress, ORDER_STEPS, orderStatusLabel } from "../utils/orderProgress";

export default function OrderProgress({ order, compact = false }) {
  const current = getOrderProgress(order);
  const progress = Math.max(0, current) / (ORDER_STEPS.length - 1) * 100;
  return <div className={`min-w-[230px] ${compact ? "space-y-3" : "space-y-4 py-2"}`} aria-label={`Order progress: ${orderStatusLabel(order)}`}>
    <div className="relative mx-3 h-1.5 rounded-full bg-slate-200" aria-hidden="true">
      <span className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500 transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${progress}%` }} />
      {current >= 0 && <span className={`absolute top-1/2 grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white text-white shadow transition-[left] duration-500 motion-reduce:transition-none ${current === 3 ? "bg-emerald-600" : "bg-blue-600"}`} style={{ left: `${progress}%` }}><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m12 3 9 5v8l-9 5-9-5V8l9-5ZM3 8l9 5 9-5M12 13v8M7.5 5.5l9 5v4" /></svg></span>}
    </div>
    <div className={`flex justify-between gap-2 font-semibold ${compact ? "text-[9px]" : "text-[10px] sm:text-xs"}`}>{ORDER_STEPS.map((label, index) => <span key={label} aria-current={index === current ? "step" : undefined} className={index <= current ? index === 3 ? "text-emerald-700" : "text-blue-700" : "text-slate-400"}>{label}</span>)}</div>
  </div>;
}
