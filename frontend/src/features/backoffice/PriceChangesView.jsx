import { useState } from "react";
import { Link } from "react-router-dom";
import AdminConsoleLayout from "../admin/components/AdminConsoleLayout";
import { Feedback, Pager, Panel, Table } from "./ui";
import { money, useData } from "./hooks";
export default function PriceChangesView() {
  const [page, setPage] = useState(0);
  const changes = useData(`/admin/price-changes?page=${page}`);
  return <AdminConsoleLayout title="Price changes" subtitle="Audit of negotiated sales. Admin changes also send an email to superadmins." activeNav="priceChanges"><Feedback error={changes.error} />
    <Panel><Table headers={["Order", "Staff ID", "Catalog amount", "Agreed amount", "Difference", "Reason", "Date"]}>{changes.data?.content.map(c => <tr key={c.id}><td><Link className="text-blue-600" to={`/superadmin/orders?orderId=${c.orderId}`}>#{c.orderId}</Link></td><td>{c.actorId}</td><td>{money(c.catalogSubtotal)}</td><td>{money(c.agreedSubtotal)}</td><td>{money(c.agreedSubtotal - c.catalogSubtotal)}</td><td>{c.reason}</td><td>{new Date(c.createdAt).toLocaleString("en-IN")}</td></tr>)}</Table>{changes.data?.content.length === 0 && <p className="p-4 text-sm text-slate-500">No negotiated sales yet.</p>}<Pager page={page} data={changes.data} onChange={setPage} /></Panel>
  </AdminConsoleLayout>;
}
