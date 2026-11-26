import { useState } from "react";
import { Link } from "react-router-dom";
import AdminConsoleLayout from "../../admin/components/AdminConsoleLayout";
import { Feedback, Pager, Panel, Table } from "../shared/ui";
import { money, useData } from "../shared/hooks";
export default function PriceChangesView() {
  const [page, setPage] = useState(0);
  const changes = useData(`/admin/price-changes?page=${page}`);
  const [search, setSearch] = useState("");
  return <AdminConsoleLayout title="Price changes" subtitle="Review negotiated prices, staff activity and the reason for each change." activeNav="priceChanges" searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search this page by order, staff or reason"><Feedback error={changes.error} />
    <div className="mb-5 grid gap-4 sm:grid-cols-3">{[["Recorded price changes", changes.data?.totalElements || 0], ["Catalog value on this page", money(changes.data?.content.reduce((sum, c) => sum + Number(c.catalogSubtotal), 0))], ["Agreed value on this page", money(changes.data?.content.reduce((sum, c) => sum + Number(c.agreedSubtotal), 0))]].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-xs uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p></div>)}</div>
    <Panel title="Negotiated sales history"><p className="mb-4 text-sm text-slate-500">Open an order to review its invoice and pricing. Amounts exclude GST.</p>{!changes.data && !changes.error && <p role="status">Loading price changes?</p>}<Table headers={["Order", "Staff ID", "Catalog amount", "Agreed amount", "Difference", "Reason", "Date"]}>{changes.data?.content.filter(c => `${c.orderId} ${c.actorId} ${c.reason}`.toLowerCase().includes(search.toLowerCase())).map(c => <tr key={c.id}><td><Link className="text-blue-600" to={`/superadmin/orders/${c.orderId}`}>#{c.orderId}</Link></td><td>{c.actorId}</td><td>{money(c.catalogSubtotal)}</td><td>{money(c.agreedSubtotal)}</td><td><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c.agreedSubtotal < c.catalogSubtotal ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{money(c.agreedSubtotal - c.catalogSubtotal)}</span></td><td>{c.reason}</td><td>{new Date(c.createdAt).toLocaleString("en-IN")}</td></tr>)}</Table>{changes.data?.content.filter(c => `${c.orderId} ${c.actorId} ${c.reason}`.toLowerCase().includes(search.toLowerCase())).length === 0 && <p className="p-4 text-sm text-slate-500">No price changes match on this page.</p>}<Pager page={page} data={changes.data} onChange={setPage} /></Panel>
  </AdminConsoleLayout>;
}
