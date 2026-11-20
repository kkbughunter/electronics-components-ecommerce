import { useData } from "./hooks";

export function Feedback({ error, message, busy }) {
  return <>{error && <p role="alert" className="my-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {message && <p role="status" className="my-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
    {busy && <p role="status" className="text-sm text-slate-500">Saving…</p>}</>;
}
export function Button({ children, primary = false, ...props }) {
  return <button type="button" {...props} className={`rounded-lg border px-4 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${primary ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-700" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>{children}</button>;
}
export function Panel({ title, children, ...props }) {
  return <section {...props} className={`mb-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 ${props.className || ""}`}>{title && <h2 className="mb-4 text-base font-semibold text-slate-900">{title}</h2>}{children}</section>;
}
export function Field({ label, value, onChange, options, multiline = false, emptyLabel = "Select an option", ...props }) {
  const shared = { ...props, "aria-label": label, value: value ?? "", onChange: e => onChange(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100" };
  return <label className="block min-w-0 text-sm text-slate-600">{label}
    {options ? <select {...shared}><option value="">{emptyLabel}</option>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select> : multiline ? <textarea rows={3} {...shared} /> : <input {...shared} />}
  </label>;
}
export function Check({ label, checked, onChange }) { return <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={!!checked} onChange={e => onChange(e.target.checked)} />{label}</label>; }
export function StateField(props) {
  const { data } = useData("/backoffice/states");
  return <Field label="State / Union territory" {...props} options={Object.entries(data || {}).sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => ({ value, label: `${value} · ${label}` }))} />;
}
export function Table({ headers, children }) {
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{headers.map(h => <th className="whitespace-nowrap p-3" key={h}>{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100 [&_td]:p-3 [&_tr]:transition [&_tr:hover]:bg-slate-50/70">{children}</tbody></table></div>;
}
export function Pager({ page, data, onChange }) { return <div className="mt-4 flex items-center gap-3"><Button disabled={!page} onClick={() => onChange(page - 1)}>Previous</Button><span className="text-sm">Page {page + 1} of {Math.max(1, data?.totalPages || 1)}</span><Button disabled={!data || data.last} onClick={() => onChange(page + 1)}>Next</Button></div>; }
