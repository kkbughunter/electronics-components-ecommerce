import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ItemTable } from "./VendorItemsView";
import AdminConsoleLayout from "../../admin/components/AdminConsoleLayout";
import AdminRightPanel from "../../admin/components/AdminRightPanel";
import { save } from "../shared/api";
import { Button, Check, Feedback, Field, Panel, StateField, Table } from "../shared/ui";
import { money, useAction, useData } from "../shared/hooks";

const empty = { name: "", contactName: "", email: "", phone: "", address: "", stateCode: "", gstin: "", active: true };
export function VendorDetailView() {
  const { vendorId } = useParams();
  const details = useData(`/admin/vendors/${vendorId}/details`);
  const products = useData("/backoffice/products");
  const data = details.data;
  return <AdminConsoleLayout activeNav="vendors" title={data?.vendor.name || "Vendor details"} subtitle="Mapped products, current prices and purchase history." topActions={<Link className="text-sm font-medium text-blue-700" to="/superadmin/vendors">← All vendors</Link>}>
    <Feedback error={details.error || products.error} />{!data && !details.error && <p role="status">Loading vendor…</p>}{data && <>
      <Panel><div className="grid gap-5 sm:grid-cols-3"><div><p className="text-xs uppercase text-slate-400">Contact</p><p className="mt-2 font-semibold">{data.vendor.contactName || data.vendor.name}</p><p className="text-sm text-slate-500">{data.vendor.phone || "No phone"}<br />{data.vendor.email || "No email"}</p></div><div><p className="text-xs uppercase text-slate-400">Business address</p><p className="mt-2 text-sm">{data.vendor.address || "Not provided"}</p><p className="mt-1 text-xs text-slate-500">GSTIN: {data.vendor.gstin || "Not provided"}</p></div><div><p className="text-xs uppercase text-slate-400">Purchasing overview</p><p className="mt-2 font-semibold">{data.items.length} mapped products · {data.purchaseOrders.length} purchase orders</p><p className="mt-1 text-sm text-slate-500">{data.vendor.active ? "Active vendor" : "Inactive vendor"}</p></div></div></Panel>
      <Mapping vendor={data.vendor} products={products.data || []} onSaved={details.reload} items={data.items} />
      <Panel title="Purchase order history">{!data.purchaseOrders.length && <p className="text-sm text-slate-500">No purchase orders for this vendor yet.</p>}{data.purchaseOrders.map(po => <details key={po.id} className="mb-3 rounded-xl border border-slate-200 p-4"><summary className="cursor-pointer text-sm font-medium"><span className="text-blue-700">{po.number || `PO #${po.id}`}</span> · {new Date(po.createdAt).toLocaleDateString("en-IN")} · {po.status.replaceAll("_", " ")} <span className="ml-3 font-semibold">{money(po.total)}</span></summary><div className="mt-4"><Table headers={["Product", "Quantity", "Purchase unit", "Vendor price / unit", "Total", "Received / ordered pieces"]}>{po.items.map(i => <tr key={i.id}><td>{i.productName}</td><td>{i.quantity}</td><td>{i.unit} ({i.piecesPerUnit} pcs)</td><td>{money(i.unitPrice)}</td><td>{money(i.total)}</td><td>{i.fulfilledPieces} / {i.orderedPieces}</td></tr>)}</Table><Link className="mt-3 inline-block text-sm font-medium text-blue-700" to={`/superadmin/purchases?orderId=${po.id}`}>Manage purchase order →</Link></div></details>)}</Panel>
    </>}
  </AdminConsoleLayout>;
}
function Mapping({ vendor, products, onSaved, items }) {
  const mappings = useData(`/admin/vendors/${vendor.id}/products`);
  const blank = { productId: "", vendorProductName: "", unit: "PCS", piecesPerUnit: 1, unitPrice: "", active: true };
  const [form, setForm] = useState(null);
  const action = useAction();
  const change = (k, v) => setForm(f => ({ ...f, [k]: v }));
  return <Panel title={`Products supplied by ${vendor.name}`}><Feedback {...action} error={action.error || mappings.error} />
    <Button primary onClick={() => setForm({ ...blank })}>Add product mapping</Button>
    <AdminRightPanel isOpen={!!form} title={form?.id ? "Edit product mapping" : "Add product mapping"} subtitle={vendor.name} busy={action.busy} onClose={() => setForm(null)}>
    <Feedback {...action} error={action.error || mappings.error} />
    {form && <form onSubmit={async e => { e.preventDefault(); const result = await action.run(() => save(`/admin/vendors/${vendor.id}/products`, { ...form, productId: Number(form.productId), piecesPerUnit: Number(form.piecesPerUnit), unitPrice: Number(form.unitPrice) }, "put")); if (result) { mappings.reload(); onSaved?.(); setForm(null); } }}><fieldset disabled={action.busy} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Catalog product" required value={form.productId} onChange={v => change("productId", v)} options={products.map(p => ({ value: p.productId, label: p.name }))} />
        <Field label="Vendor’s product name" maxLength={200} value={form.vendorProductName} onChange={v => change("vendorProductName", v)} />
        <Field label="Purchase unit (PCS, BOX…)" required maxLength={20} value={form.unit} onChange={v => change("unit", v)} />
        <Field label="Pieces per purchase unit" required type="number" min="1" step="1" value={form.piecesPerUnit} onChange={v => change("piecesPerUnit", v)} />
        <Field label="Purchase price per unit (excluding GST)" required type="number" min="0" step="0.01" value={form.unitPrice} onChange={v => change("unitPrice", v)} />
      </div><Check label="Active mapping" checked={form.active} onChange={v => change("active", v)} />
      <div className="flex gap-2"><Button primary type="submit">Save product mapping</Button><Button onClick={() => setForm(null)}>Cancel</Button></div>
    </fieldset></form>}
    </AdminRightPanel>
    <p className="mt-4 text-xs text-slate-500">Prices exclude GST. Vendor costs and differences are compared per piece.</p><div className="mt-5"><ItemTable items={items} onEdit={item => { const mapping = mappings.data?.find(m => m.id === item.id); if (mapping) setForm({ ...mapping }); }} /></div>
  </Panel>;
}
export default function VendorsView() {
  const vendors = useData("/admin/vendors");
  const [form, setForm] = useState(null);
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const action = useAction();
  const change = (k, v) => setForm(f => ({ ...f, [k]: v }));
  return <AdminConsoleLayout activeNav="vendors" title="Vendors" subtitle="Manage suppliers and their purchase prices." searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search vendors, contacts or email" topActions={<Button primary onClick={() => setForm({ ...empty })}>Create vendor</Button>}>
    <Feedback {...action} error={action.error || vendors.error} />
    <AdminRightPanel isOpen={!!form} title={form?.id ? "Edit vendor" : "New vendor"} subtitle="Manage vendor contact and billing details." busy={action.busy} onClose={() => setForm(null)}>
    <Feedback {...action} />
    {form && <form onSubmit={async e => { e.preventDefault(); if (await action.run(() => save(`/admin/vendors${form.id ? `/${form.id}` : ""}`, form, form.id ? "put" : "post"))) { vendors.reload(); setForm(null); } }}><fieldset disabled={action.busy} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Vendor name" required maxLength={200} value={form.name} onChange={v => change("name", v)} />
        <Field label="Contact person" maxLength={200} value={form.contactName} onChange={v => change("contactName", v)} />
        <Field label="Phone" maxLength={30} value={form.phone} onChange={v => change("phone", v)} />
        <Field label="Email" type="email" value={form.email} onChange={v => change("email", v)} />
        <StateField value={form.stateCode} onChange={v => change("stateCode", v)} />
        <Field label="GSTIN" maxLength={15} value={form.gstin} onChange={v => change("gstin", v.toUpperCase())} />
        <Field label="Address" multiline maxLength={1000} value={form.address} onChange={v => change("address", v)} />
      </div><Check label="Active vendor" checked={form.active} onChange={v => change("active", v)} /><div className="flex gap-2"><Button primary type="submit">Save vendor</Button><Button onClick={() => setForm(null)}>Cancel</Button></div>
    </fieldset></form>}
    </AdminRightPanel>
    <Panel>{!vendors.data && !vendors.error && <p role="status" className="py-6 text-slate-500">Loading vendors...</p>}<Table headers={["Vendor", "Contact", "Status", "Actions"]}>{vendors.data?.filter(v => `${v.name} ${v.contactName} ${v.email}`.toLowerCase().includes(search.toLowerCase())).map(v => <tr key={v.id}><td><Link className="font-semibold text-blue-700 hover:underline" to={`/superadmin/vendors/${v.id}`}>{v.name}</Link><p className="text-xs text-slate-500">{v.address}</p></td><td>{v.contactName}<br />{v.phone}<br />{v.email}</td><td>{v.active ? "Active" : "Inactive"}</td><td><div className="flex flex-wrap gap-2"><Button onClick={() => setForm({ ...v })}>Edit</Button><Button onClick={() => navigate(`/superadmin/vendors/${v.id}`)}>View vendor</Button></div></td></tr>)}</Table>{vendors.data?.filter(v => `${v.name} ${v.contactName} ${v.email}`.toLowerCase().includes(search.toLowerCase())).length === 0 && <p className="p-4">No vendors match. Create a vendor or update your search.</p>}</Panel>

  </AdminConsoleLayout>;
}
