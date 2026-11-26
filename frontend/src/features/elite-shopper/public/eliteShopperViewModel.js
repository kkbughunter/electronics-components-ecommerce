const money = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(value) || 0);
export const amountLabel = value => value == null ? "Hidden" : money(value);
export const eventPhase = (event, now = new Date()) => {
  if (event.status === "COMPLETED") return "Completed";
  if (event.status === "CANCELLED") return "Cancelled";
  if (now < new Date(event.startAt)) return "Upcoming";
  if (now > new Date(event.endAt)) return "Completed";
  return "Live now";
};
export const prizeProductPath = prize => prize.productPath || `/products/${prize.productId}`;
export const rankLabel = rank => Number(rank) > 0 ? `#${rank}` : "Not ranked";
export const winnerPodium = winners => [...(winners || [])].sort((a, b) => a.prizePosition - b.prizePosition);
export const standingProgress = standing => {
  const target = Number(standing.amount) + Number(standing.remainingAmount || 0);
  const percent = target > 0 ? Math.round(Number(standing.amount) / target * 1000) / 10 : 100;
  return { percent, label: standing.nextPrizePosition ? `${money(standing.remainingAmount)} to Prize ${standing.nextPrizePosition}` : "Top threshold achieved" };
};
