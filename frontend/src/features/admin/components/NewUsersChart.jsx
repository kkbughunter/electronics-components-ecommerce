const formatCount = (value) => new Intl.NumberFormat("en-IN").format(Number(value || 0));

/** Bar chart of new customer registrations per month. Data comes from the new-users analytics endpoint. */
const NewUsersChart = ({ months = [], total = 0, loading = false, error = "" }) => {
  const width = 760;
  const height = 240;
  const left = 36;
  const right = 12;
  const top = 20;
  const bottom = 36;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const maximum = Math.max(1, ...months.map((point) => point.count));
  const slot = months.length ? chartWidth / months.length : chartWidth;
  const barWidth = Math.min(44, slot * 0.6);

  return (
    <article className="rounded-2xl border border-[#e2e6ee] bg-white p-3 sm:p-4" aria-label="New users, last 12 months">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#111827]">New users</h2>
          <p className="text-xs text-[#94a3b8]">Customers who registered in the last 12 months</p>
        </div>
        <p className="text-sm font-semibold text-[#334155]">
          Total: <span className="text-lg font-bold text-slate-900">{formatCount(total)}</span>
        </p>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-rose-700">{error}</p>
      ) : loading ? (
        <p className="py-16 text-center text-sm text-[#64748b]">Loading chart...</p>
      ) : months.length ? (
        <div className="overflow-x-auto">
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="New customers per month" className="min-w-[560px] w-full">
            {[0, 0.5, 1].map((fraction) => {
              const y = top + chartHeight - fraction * chartHeight;
              return (
                <g key={fraction}>
                  <line x1={left} x2={width - right} y1={y} y2={y} stroke="#e2e8f0" />
                  <text x={left - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                    {formatCount(Math.round(maximum * fraction))}
                  </text>
                </g>
              );
            })}
            {months.map((point, index) => {
              const barHeight = (point.count / maximum) * chartHeight;
              const x = left + index * slot + (slot - barWidth) / 2;
              const y = top + chartHeight - barHeight;
              return (
                <g key={point.month}>
                  <rect x={x} y={y} width={barWidth} height={Math.max(barHeight, point.count > 0 ? 2 : 0)} rx="4" fill="#7c3aed">
                    <title>{`${point.label}: ${formatCount(point.count)} new customers`}</title>
                  </rect>
                  <text x={x + barWidth / 2} y={y - 5} textAnchor="middle" fontSize="10" fontWeight="600" fill="#334155">
                    {formatCount(point.count)}
                  </text>
                  <text x={x + barWidth / 2} y={height - 14} textAnchor="middle" fontSize="10" fill="#64748b">
                    {point.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        <p className="py-16 text-center text-sm text-[#64748b]">No registration data yet.</p>
      )}
    </article>
  );
};

export default NewUsersChart;
