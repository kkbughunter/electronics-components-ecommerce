export function promotionExpiry(endDt, now = Date.now()) {
  if (!endDt) return "No end date";
  const remaining = new Date(endDt).getTime() - now;
  if (!Number.isFinite(remaining)) return "Invalid end date";
  if (remaining <= 0) return "Ended";
  if (remaining < 86400000) return "Less than 1 day left";
  const days = Math.ceil(remaining / 86400000);
  return `${days} ${days === 1 ? "day" : "days"} left`;
}
