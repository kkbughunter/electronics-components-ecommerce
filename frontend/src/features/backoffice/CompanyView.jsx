import { useState } from "react";
import AdminConsoleLayout from "../admin/components/AdminConsoleLayout";
import AdminRightPanel from "../admin/components/AdminRightPanel";
import { save } from "./api";
import { Button, Check, Feedback, Field, Panel, StateField, Table } from "./ui";
import { useAction, useData } from "./hooks";

function Settings({ initial, refresh }) {
  const [form, setForm] = useState(initial);
  const [open, setOpen] = useState(false);
  const action = useAction();
  const change = (k, v) => setForm(f => ({ ...f, [k]: v }));
  return <><Button primary onClick={() => setOpen(true)}>Edit billing settings</Button><AdminRightPanel isOpen={open} title="Edit billing settings" subtitle="Seller details, billing, and purchase-cost policy." busy={action.busy} onClose={() => setOpen(false)}><form onSubmit={async e => { e.preventDefault(); if (await action.run(() => save("/admin/company-detail", form, "put"))) { refresh(); setOpen(false); } }}><fieldset disabled={action.busy} className="space-y-5">
    <Feedback {...action} /><div className="grid gap-4 sm:grid-cols-2">
      <Field label="Registered business name" required maxLength={200} value={form.businessName} onChange={v => change("businessName", v)} />
      <Field label="Invoice prefix (1–3 uppercase letters / digits)" required maxLength={3} pattern="[A-Z0-9]{1,3}" value={form.invoicePrefix} onChange={v => change("invoicePrefix", v.toUpperCase())} />
      <Field label="Business address" multiline required={form.billingEnabled} maxLength={1000} value={form.address} onChange={v => change("address", v)} />
      <StateField required={form.billingEnabled} value={form.stateCode} onChange={v => change("stateCode", v)} />
      <Field label="GSTIN" required={form.billingEnabled && form.gstRegistered} maxLength={15} value={form.gstin} onChange={v => change("gstin", v.toUpperCase())} />
      <Field label="Email" type="email" value={form.email} onChange={v => change("email", v)} />
      <Field label="Phone" maxLength={30} value={form.phone} onChange={v => change("phone", v)} />
      <Field label="Purchase-cost baseline" required value={form.costPolicy} onChange={v => change("costPolicy", v)} options={[{ value: "HIGHEST", label: "Highest known purchase cost" }, { value: "LATEST", label: "Latest received purchase cost" }, { value: "AVERAGE", label: "Weighted average stock cost" }]} />
    </div>
    <p className="text-sm text-slate-600">All sales must stay strictly above this cost, after item and order discounts. Latest and average use the highest known vendor cost until the first receipt. Unknown purchase costs block sales.</p>
    <Check label="GST registered business" checked={form.gstRegistered} onChange={v => change("gstRegistered", v)} />
    <Check label="Enable live bills using these business details" checked={form.billingEnabled} onChange={v => change("billingEnabled", v)} />
    {!form.billingEnabled && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Bills are marked DEVELOPMENT until live billing is enabled. Enter your real business details and product HSN codes before enabling.</p>}
    <Field label="Bill declaration" multiline maxLength={1000} value={form.declaration} onChange={v => change("declaration", v)} />
    <Button primary type="submit">Save company details</Button>
  </fieldset></form></AdminRightPanel></>;
}
function Metadata({ product, onEdit }) {
  return <tr><td>{product.name}</td><td>{product.gstPercentage}%</td><td>{product.hsnCode || "—"}</td><td>{product.baseUnit || "PCS"}</td><td><Button onClick={() => onEdit(product)}>Edit</Button></td></tr>;
}
function ProductBillingEditor({ product, close, refresh }) {
  const [hsnCode, setHsn] = useState(product?.hsnCode || "");
  const [baseUnit, setUnit] = useState(product?.baseUnit || "PCS");
  const action = useAction();
  return <AdminRightPanel isOpen={!!product} title="Edit product billing details" subtitle={product?.name || ""} busy={action.busy} onClose={close}>{product && <form onSubmit={async e => { e.preventDefault(); if (await action.run(() => save(`/admin/products/${product.productId}/billing`, { hsnCode, baseUnit }, "put"))) { refresh(); close(); } }}><fieldset disabled={action.busy} className="space-y-4"><Field label="HSN code" value={hsnCode} maxLength={8} onChange={setHsn} /><Field label="Sale unit" value={baseUnit} maxLength={20} onChange={setUnit} /><Feedback {...action} /><div className="flex gap-2"><Button primary type="submit" disabled={!baseUnit}>Save billing details</Button><Button onClick={close}>Cancel</Button></div></fieldset></form>}</AdminRightPanel>;
}
export default function CompanyView() {
  const company = useData("/admin/company-detail");
  const products = useData("/backoffice/products");
  const [editingProduct, setEditingProduct] = useState(null);
  return <AdminConsoleLayout title="Company details" activeNav="company" subtitle="Seller details, billing and purchase-cost policy.">
    <Feedback error={company.error || products.error} />
    <Panel title="Billing settings">{company.data ? <Settings initial={company.data} refresh={company.reload} /> : <p>Loading settings…</p>}</Panel>
    <Panel title="Product billing details"><p className="mb-4 text-sm text-slate-600">Set each product’s combined GST rate in Products. Bills split it into CGST + SGST/UTGST or IGST using the place of supply. Product prices exclude GST.</p>
      <Table headers={["Product", "GST rate", "HSN", "Unit", "Action"]}>{products.data?.map(p => <Metadata key={p.productId} product={p} onEdit={setEditingProduct} />)}</Table>
    </Panel>
    <ProductBillingEditor key={editingProduct?.productId || "closed"} product={editingProduct} close={() => setEditingProduct(null)} refresh={products.reload} />
  </AdminConsoleLayout>;
}
