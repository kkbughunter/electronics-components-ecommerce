import { Link } from 'react-router-dom';
import { Button } from '../shared/ui';
import { money } from './reportModel';

export function ReportLinks({ current }) {
  return <nav aria-label="Inventory reports" className="mb-5 flex flex-wrap gap-2">
    {[['overall-report', 'Overall Report'], ['order-profit', 'Order Profit']].map(([path, label]) => <Link key={path} to={`/superadmin/${path}`} aria-current={current === path ? 'page' : undefined} className={`rounded-lg border px-4 py-2 text-sm font-semibold ${current === path ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>{label}</Link>)}
    <Link to="/superadmin/finance" className="px-4 py-2 text-sm text-blue-700 underline">Finance & expenses</Link>
  </nav>;
}
export function ReportNote({ warnings = [] }) {
  return <div className="mb-5 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-slate-700">
    <p><strong>All-time report · FIFO for new sales.</strong> Oldest received stock is used first. Historical sales retain their recorded batch allocations.</p>
    <p>Sales totals are merchandise revenue after discounts, excluding GST and delivery. Gross profit deducts the allocated purchase cost; payment fees and other expenses are in Finance. Only paid sales count as revenue.</p>
    <p>Current stock reflects unpaid commitments, returns and adjustments too. Opening stock is labelled separately from received purchases. “Unknown” means the historical cost or allocation is missing.</p>
    {warnings.length > 0 && <div role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900"><strong>Stock reconciliation needed</strong><ul className="mt-1 list-disc pl-5">{warnings.map(warning => <li key={warning}>{warning}</li>)}</ul></div>}
  </div>;
}
export function ReportState({ data, error, reload }) {
  if (error) return <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5"><p className="mb-3 text-rose-700">{error}</p><Button onClick={reload}>Retry report</Button></div>;
  return !data ? <p role="status" className="p-6 text-slate-600">Loading report…</p> : null;
}
export function Metrics({ items }) {
  return <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{items.map(([label, value, detail]) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-5">
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
    <p className={`mt-2 text-2xl font-semibold tabular-nums ${value != null && value < 0 ? 'text-rose-700' : 'text-slate-900'}`}>{money(value)}</p>
    {detail && <p className="mt-2 text-xs text-slate-500">{detail}</p>}
  </article>)}</div>;
}
export function Amount({ value }) { return <span className={`whitespace-nowrap tabular-nums ${value == null ? 'text-amber-700' : value < 0 ? 'text-rose-700' : ''}`}>{money(value)}</span>; }
