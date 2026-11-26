const RANGE_OPTIONS = [
  { value: 3, label: "Last 3 months" },
  { value: 6, label: "Last 6 months" },
  { value: 12, label: "Last 12 months" },
];

const RegistrationChart = ({ points }) => {
  const width = 760;
  const height = 250;
  const left = 44;
  const right = 18;
  const top = 24;
  const bottom = 42;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const maximum = Math.max(1, ...points.map(point => point.count));
  const x = index => left + (points.length === 1 ? chartWidth / 2 : index * chartWidth / (points.length - 1));
  const y = value => top + chartHeight - value / maximum * chartHeight;
  const line = points.map((point, index) => `${x(index)},${y(point.count)}`).join(" ");
  const area = `${left},${top + chartHeight} ${line} ${x(points.length - 1)},${top + chartHeight}`;

  return <div className="overflow-x-auto"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="New customer registrations by month" className="min-w-[620px] w-full">
    <defs><linearGradient id="customerRegistrationFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity=".3"/><stop offset="100%" stopColor="#2563eb" stopOpacity=".02"/></linearGradient></defs>
    {[0,.25,.5,.75,1].map(fraction=><g key={fraction}><line x1={left} x2={width-right} y1={top+chartHeight-fraction*chartHeight} y2={top+chartHeight-fraction*chartHeight} stroke="#e2e8f0"/><text x={left-8} y={top+chartHeight-fraction*chartHeight+4} textAnchor="end" fontSize="10" fill="#64748b">{Math.round(maximum*fraction)}</text></g>)}
    <polygon points={area} fill="url(#customerRegistrationFill)"/><polyline points={line} fill="none" stroke="#2563eb" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>
    {points.map((point,index)=><g key={point.key}><circle cx={x(index)} cy={y(point.count)} r="4" fill="#2563eb" stroke="white" strokeWidth="2"><title>{point.key}: {point.count} new customers</title></circle><text x={x(index)} y={height-15} textAnchor="middle" fontSize="10" fill="#64748b">{point.label}</text></g>)}
  </svg></div>;
};

const LocationChart = ({ locations }) => {
  const visible = locations.slice(0, 8);
  const maximum = Math.max(1, ...visible.map(item => item.count));
  return <div className="mt-5 space-y-4">{visible.length ? visible.map((item,index)=><div key={item.location}>
    <div className="mb-1.5 flex items-center justify-between gap-3 text-xs"><span className="truncate font-semibold text-slate-700"><span className="mr-2 text-slate-400">{index+1}</span>{item.location}</span><span className="font-bold text-slate-900">{item.count}</span></div>
    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500" style={{width:`${item.count/maximum*100}%`}}/></div>
  </div>) : <p className="py-12 text-center text-sm text-slate-500">No active customers registered in this period.</p>}</div>;
};

export default function CustomerAnalyticsPanel({ analytics, months, onMonthsChange, loading }) {
  return <section className="space-y-4" aria-label="Customer analytics">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-bold text-slate-900">Customer analytics</h2><p className="text-xs text-slate-500">Registration growth and active customer locations</p></div><label className="text-xs font-semibold text-slate-600">Period<select value={months} onChange={event=>onMonthsChange(Number(event.target.value))} className="ml-2 h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800">{RANGE_OPTIONS.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></label></div>
    <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-600">New registrations</p><p className="mt-1 text-3xl font-black text-slate-900">{loading?"—":analytics.totalRegistrations}</p><p className="text-xs text-slate-500">Customers registered in selected period</p></div><span className="rounded-xl bg-blue-50 p-3 text-blue-700"><svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true"><path d="M15 12a4 4 0 1 0-6 3.46V18H6a3 3 0 0 0-3 3h18a3 3 0 0 0-3-3h-3v-2.54A4 4 0 0 0 15 12Zm-3-2a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm6-4V3h2v3h3v2h-3v3h-2V8h-3V6h3Z"/></svg></span></div><RegistrationChart points={analytics.monthlyRegistrations}/></article>
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-violet-600">Active by location</p><p className="mt-1 text-3xl font-black text-slate-900">{loading?"—":analytics.activeCustomers}</p><p className="text-xs text-slate-500">Active customers registered in selected period</p></div><span className="rounded-xl bg-violet-50 p-3 text-violet-700"><svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 10a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z"/></svg></span></div><LocationChart locations={analytics.activeByLocation}/>{analytics.activeByLocation.length>8?<p className="mt-4 text-xs text-slate-400">Showing top 8 of {analytics.activeByLocation.length} locations</p>:null}</article>
    </div>
  </section>;
}
