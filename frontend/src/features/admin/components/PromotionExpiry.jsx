import { useEffect, useState } from "react";
import { promotionExpiry } from "../utils/promotionExpiry";

export default function PromotionExpiry({ endDt }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const label = promotionExpiry(endDt, now);
  const valid = endDt && Number.isFinite(new Date(endDt).getTime());
  return (
    <div className="whitespace-nowrap text-xs">
      <p className={label === "Ended" ? "font-semibold text-rose-700" : "font-semibold text-slate-700"}>{label}</p>
      {valid && <time dateTime={endDt} className="mt-1 block text-slate-500">{new Date(endDt).toLocaleString()}</time>}
    </div>
  );
}
