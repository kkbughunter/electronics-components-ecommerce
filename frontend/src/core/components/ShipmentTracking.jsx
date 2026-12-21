import { useEffect, useRef, useState } from "react";

/** Courier, AWB number (with copy) and a link to the courier's tracking page; nothing until the order ships. */
export default function ShipmentTracking({ courierName, awbNumber, trackingUrl, className = "" }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!awbNumber) return null;
  const courier = courierName || "the courier";
  const link = /^https:\/\//.test(trackingUrl || "") ? trackingUrl : null;
  const canCopy = typeof navigator !== "undefined" && Boolean(navigator.clipboard);
  const copy = () => navigator.clipboard.writeText(awbNumber).then(() => {
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }, () => setCopied(false));
  return <section aria-label="Shipment tracking" className={`rounded-xl border border-blue-100 bg-blue-50/60 p-4 ${className}`}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Shipped with {courier}</p>
        <p className="mt-1 text-xs text-slate-600">AWB number</p>
        <p className="flex flex-wrap items-center gap-2">
          <span className="break-all font-mono text-base font-semibold text-slate-900">{awbNumber}</span>
          {canCopy && <button type="button" onClick={copy} className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">{copied ? "Copied" : "Copy"}<span className="sr-only"> AWB number</span></button>}
        </p>
      </div>
      {link && <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700">Track on {courier} ↗<span className="sr-only"> (opens in a new tab)</span></a>}
    </div>
    {link && <p className="mt-2 text-xs text-slate-500">Enter the AWB number on the {courier} page to see where the parcel is.</p>}
  </section>;
}
