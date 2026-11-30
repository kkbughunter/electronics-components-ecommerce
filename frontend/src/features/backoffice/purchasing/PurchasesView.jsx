import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import AdminConsoleLayout from "../../admin/components/AdminConsoleLayout";
import { Button, Feedback, Pager, Panel, Table } from "../shared/ui";
import { money, useData } from "../shared/hooks";

export default function PurchasesView() {
  const [page, setPage] = useState(0);
  const orders = useData(`/admin/purchase-orders?page=${page}`);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selected = Number(searchParams.get("orderId")) || null;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  if (selected) return <Navigate to={`/superadmin/purchases/${selected}`} replace />;
  return <AdminConsoleLayout title="Purchase orders" activeNav="purchases" subtitle="Order from vendors and receive stock in partial deliveries." searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search orders on this page" topActions={<Button primary onClick={() => navigate("/superadmin/purchases/new")}>Create purchase order</Button>}>
    <Feedback error={orders.error} />
    <div className="mb-5 grid gap-3 sm:grid-cols-3">{[["Total purchase orders", orders.data?.totalElements || 0], ["Open on this page", orders.data?.content.filter(o => ["DRAFT", "ORDERED", "PARTIALLY_RECEIVED"].includes(o.status)).length || 0], ["Order value on this page", money(orders.data?.content.reduce((sum, o) => sum + Number(o.total), 0))]].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-xs uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}</div>
    <Panel><div className="mb-4 flex flex-wrap gap-2">{["", "DRAFT", "ORDERED", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"].map(value => <button type="button" key={value} onClick={() => setStatus(value)} className={`rounded-full px-3 py-2 text-xs font-medium ${status === value ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"}`}>{value.replaceAll("_", " ") || "All statuses"}</button>)}</div><Table headers={["Purchase order", "Vendor", "Status", "Expected", "Ordered total", "Action"]}>{orders.data?.content.filter(o => (!status || o.status === status) && `${o.number} ${o.vendorName}`.toLowerCase().includes(search.toLowerCase())).map(o => <tr key={o.id}><td>{o.number}</td><td>{o.vendorName}</td><td><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${o.status === "RECEIVED" ? "bg-emerald-50 text-emerald-700" : o.status === "DRAFT" || o.status === "CLOSED" ? "bg-slate-100 text-slate-600" : "bg-blue-50 text-blue-700"}`}>{o.status.replaceAll("_", " ")}</span></td><td>{o.expectedDate || "—"}</td><td>{money(o.total)}</td><td><Button onClick={() => navigate(`/superadmin/purchases/${o.id}`)}>Open</Button></td></tr>)}</Table>{orders.data?.content.filter(o => (!status || o.status === status) && `${o.number} ${o.vendorName}`.toLowerCase().includes(search.toLowerCase())).length === 0 && <p className="p-4 text-sm text-slate-500">No purchase orders match on this page.</p>}<Pager page={page} data={orders.data} onChange={setPage} /></Panel>
  </AdminConsoleLayout>;
}
