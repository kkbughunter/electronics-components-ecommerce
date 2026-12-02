export default function LowStockNotice({ quantity }) {
  const remaining = Number(quantity);
  if (remaining <= 0 || remaining > 5) return null;

  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
      <p className="text-sm font-semibold">Only {remaining} left in stock. Make it yours!</p>
      <div aria-hidden="true" className="mt-2 flex gap-1">
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} className={`h-1 flex-1 rounded-full ${index < remaining ? "bg-red-500" : "bg-red-200"}`} />
        ))}
      </div>
    </div>
  );
}
