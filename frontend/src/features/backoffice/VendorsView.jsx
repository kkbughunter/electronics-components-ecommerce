import { useState } from "react";
import AdminConsoleLayout from "../admin/components/AdminConsoleLayout";
import AdminRightPanel from "../admin/components/AdminRightPanel";
import { save } from "./api";
import { Button, Check, Feedback, Field, Panel, StateField, Table } from "./ui";
import { money, useAction, useData } from "./hooks";

const empty = { name: "", contactName: "", email: "", phone: "", address: "", stateCode: "", gstin: "", active: true };
function Mapping({ vendor, products }) {
  const mappings = useData(`/admin/vendors/${vendor.id}/products`);
  const blank = { productId: "", vendorProductName: "", unit: "PCS", piecesPerUnit: 1, unitPrice: "", active: true };
  const [form, setForm] = useState(null);
  const action = useAction();
  const change = (k, v) => setForm(f => ({ ...f, [k]: v }));
  return <Panel title={`Products supplied by ${vendor.name}`}><Feedback {...action} error={action.error || mappings.error} />
    <Button primary onClick={() => setForm({ ...blank })}>Add product mapping</Button>
    <AdminRightPanel isOpen={!!form} title={form?.id ? "Edit product mapping" : "Add product mapping"} subtitle={vendor.name} busy={action.busy} onClose={() => setForm(null)}>
    <Feedback {...action} error={action.error || mappings.error} />
    {form && <form onSubmit={async e => { e.preventDefault(); const result = await action.run(() => save(`/admin/vendors/${vendor.id}/products`, { ...form, productId: Number(form.productId), piecesPerUnit: Number(form.piecesPerUnit), unitPrice: Number(form.unitPrice) }, "put")); if (result) { mappings.reload(); setForm(null); } }}><fieldset disabled={action.busy} className="space-y-4">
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
    <div className="mt-5"><Table headers={["Product", "Unit", "Pieces / unit", "Purchase price", "Status", "Action"]}>{mappings.data?.map(m => <tr key={m.id}><td>{products.find(p => p.productId === m.productId)?.name || m.vendorProductName || `Product #${m.productId}`}</td><td>{m.unit}</td><td>{m.piecesPerUnit}</td><td>{money(m.unitPrice)}</td><td>{m.active ? "Active" : "Inactive"}</td><td><Button onClick={() => setForm({ ...m })}>Edit</Button></td></tr>)}</Table></div>
  </Panel>;
}
export default function VendorsView() {
  const vendors = useData("/admin/vendors");
  const products = useData("/backoffice/products");
  const [form, setForm] = useState(null);
  const [selected, setSelected] = useState(null);
  const action = useAction();
  const change = (k, v) => setForm(f => ({ ...f, [k]: v }));
  return <AdminConsoleLayout activeNav="vendors" title="Vendors" subtitle="Manage suppliers and their purchase prices." topActions={<Button primary onClick={() => setForm({ ...empty })}>Create vendor</Button>}>
    <Feedback {...action} error={action.error || vendors.error || products.error} />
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
    <Panel><Table headers={["Vendor", "Contact", "Status", "Actions"]}>{vendors.data?.map(v => <tr key={v.id}><td><strong>{v.name}</strong><p className="text-xs text-slate-500">{v.address}</p></td><td>{v.contactName}<br />{v.phone}<br />{v.email}</td><td>{v.active ? "Active" : "Inactive"}</td><td><div className="flex flex-wrap gap-2"><Button onClick={() => setForm({ ...v })}>Edit</Button><Button onClick={() => setSelected(v)}>Products & prices</Button></div></td></tr>)}</Table>{vendors.data?.length === 0 && <p className="p-4">Create your first vendor to start purchasing.</p>}</Panel>
    {selected && <Mapping key={selected.id} vendor={selected} products={products.data || []} />}
  </AdminConsoleLayout>;
}
