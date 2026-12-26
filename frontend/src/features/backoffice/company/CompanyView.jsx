import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import AdminConsoleLayout from "../../admin/components/AdminConsoleLayout";
import AdminRightPanel from "../../admin/components/AdminRightPanel";
import { save } from "../shared/api";
import { Button, Check, Feedback, Field, Panel, StateField, Table } from "../shared/ui";
import { money, useAction, useData } from "../shared/hooks";
import productApi from "../../../core/api/productApi";

const draftRows = stateCharges => stateCharges.map(r => ({ id: r.stateCode, stateCode: r.stateCode, amount: String(r.amount) }));
function DeliveryChargesForm({ initial, states }) {
  const [standard, setStandard] = useState(String(initial.defaultCharge));
  const [maxWeight, setMaxWeight] = useState(String(initial.maxOrderWeightKg));
  const [rows, setRows] = useState(() => draftRows(initial.stateCharges));
  const action = useAction();
  const stateName = code => states[code] || code;
  const allStates = Object.entries(states).sort((a, b) => a[1].localeCompare(b[1]));
  const used = new Set(rows.map(r => r.stateCode).filter(Boolean));
  const change = (id, key, value) => setRows(all => all.map(r => r.id === id ? { ...r, [key]: value } : r));
  const listed = rows.filter(r => r.stateCode && r.amount !== "");
  const submit = async e => {
    e.preventDefault();
    const saved = await action.run(() => save("/admin/delivery-charges", {
      defaultCharge: Number(standard), maxOrderWeightKg: Number(maxWeight),
      stateCharges: rows.map(r => ({ stateCode: r.stateCode, amount: Number(r.amount) })),
    }, "put"), "Delivery charges saved");
    if (saved) { setStandard(String(saved.defaultCharge)); setMaxWeight(String(saved.maxOrderWeightKg)); setRows(draftRows(saved.stateCharges)); }
  };
  return <form className="space-y-5" onSubmit={submit}><fieldset disabled={action.busy} className="space-y-5">
    <p className="text-sm text-slate-600">Each order pays one fixed delivery charge for its shipping state, whatever the number of items. Payment provider charges are shown separately at checkout.</p>
    <div className="grid gap-4 sm:grid-cols-2">
      <div><Field label="Standard delivery charge (₹)" type="number" min="0" max="99999.99" step="0.01" required value={standard} onChange={setStandard} />
        <p className="mt-1 text-xs text-slate-500">For every state without its own charge below, and for addresses whose state is not recognised.</p></div>
      <div><Field label="Maximum order weight (kg)" type="number" min="0.01" max="1000" step="0.01" required value={maxWeight} onChange={setMaxWeight} />
        <p className="mt-1 text-xs text-slate-500">Heavier carts must be split into separate orders at checkout.</p></div>
    </div>
    <div className="space-y-3">
      <div><h3 className="text-sm font-semibold text-slate-900">State charges</h3><p className="text-xs text-slate-500">These states pay their own charge instead of the standard one.</p></div>
      {rows.map(row => <div key={row.id} className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto] sm:items-end">
        <Field label="State" required emptyLabel="Choose a state" value={row.stateCode} onChange={v => change(row.id, "stateCode", v)}
          options={allStates.filter(([code]) => code === row.stateCode || !used.has(code)).map(([value, label]) => ({ value, label }))} />
        <Field label={`${row.stateCode ? stateName(row.stateCode) : "New state"} charge (₹)`} type="number" min="0" max="99999.99" step="0.01" required value={row.amount} onChange={v => change(row.id, "amount", v)} />
        <Button onClick={() => setRows(all => all.filter(r => r.id !== row.id))}>Remove</Button>
      </div>)}
      {!rows.length && <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">No state has its own charge: every order pays the standard charge.</p>}
      <Button disabled={used.size >= allStates.length} onClick={() => setRows(all => [...all, { id: crypto.randomUUID(), stateCode: "", amount: standard }])}>Add state charge</Button>
    </div>
    <div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-medium text-slate-900">Customers pay</p>
      <ul className="mt-2 flex flex-wrap gap-2">{listed.map(r => <li key={r.id} className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">{stateName(r.stateCode)}: {money(r.amount)}</li>)}
        <li className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200">{listed.length ? "All other states" : "Every state"}: {money(standard)}</li></ul></div>
    <Feedback {...action} />
    <Button primary type="submit">Save delivery charges</Button>
  </fieldset></form>;
}
function DeliveryChargeSettings() {
  const charges = useData("/admin/delivery-charges");
  const states = useData("/backoffice/states");
  const loaded = charges.data && states.data;
  const valid = loaded && Array.isArray(charges.data.stateCharges);
  return <Panel id="delivery-charges" title="Delivery charges">
    <Feedback error={charges.error || states.error || (loaded && !valid ? "Delivery charges could not be read. Reload the page to try again." : "")} />
    {valid ? <DeliveryChargesForm initial={charges.data} states={states.data} /> : !loaded && !charges.error && !states.error && <p className="text-sm text-slate-500">Loading delivery charges…</p>}
  </Panel>;
}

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
    <div>
      <Field label="Bill declaration" multiline rows={6} maxLength={1000} value={form.declaration} onChange={v => change("declaration", v)} aria-describedby="declaration-help" />
      <p id="declaration-help" className="mt-1 flex justify-between gap-3 text-xs text-slate-500"><span>Printed in the Declaration box of every new bill, line by line as typed (blank lines add space). Bills already issued keep the text they were issued with.</span><span className="shrink-0">{(form.declaration || "").length}/1000</span></p>
      <div className="mt-3 rounded-lg border border-slate-300 bg-white p-3" aria-label="Bill declaration preview">
        <p className="text-[11px] text-slate-400">Declaration (preview)</p>
        <p className="mt-1 whitespace-pre-line text-xs leading-5 text-slate-800">{(form.declaration || "").trim() || "—"}</p>
      </div>
    </div>
    <Button primary type="submit">Save company details</Button>
  </fieldset></form></AdminRightPanel></>;
}
function Metadata({ product, onEdit }) {
  return <tr><td>{product.name}</td><td>{product.gstPercentage}%</td><td>{product.hsnCode || "—"}</td><td>{product.baseUnit || "PCS"}</td><td><Button onClick={() => onEdit(product)}>Edit</Button></td></tr>;
}
function ProductBillingEditor({ product, close, refresh }) {
  const [hsnCode, setHsn] = useState(product?.hsnCode || "");
  const [baseUnit, setUnit] = useState(product?.baseUnit || "PCS");
  const [gstPercentage, setGstPercentage] = useState(String(product?.gstPercentage ?? 0));
  const action = useAction();
  return <AdminRightPanel isOpen={!!product} title="Edit product billing details" subtitle={product?.name || ""} busy={action.busy} onClose={close}>{product && <form onSubmit={async e => { e.preventDefault(); const result = await action.run(async () => { await productApi.updateProduct(product.productId, { name: product.name, description: product.description || null, price: Number(product.price), maxPrice: Number(product.maxPrice ?? product.price), gstPercentage: Number(gstPercentage), stockQuantity: Number(product.stockQuantity), expectedStockQuantity: Number(product.stockQuantity), widthCm: Number(product.widthCm ?? 0), heightCm: Number(product.heightCm ?? 0), weightKg: Number(product.weightKg ?? 0), mainImageUploadId: product.mainImageUploadId || null, productTag: product.productTag || null, categoryId: product.categoryId ? Number(product.categoryId) : null }); await save(`/admin/products/${product.productId}/billing`, { hsnCode, baseUnit }, "put"); return true; }); if (result) { refresh(); close(); } }}><fieldset disabled={action.busy} className="space-y-4"><Field label="HSN code" value={hsnCode} maxLength={8} onChange={setHsn} /><Field label="GST %" type="number" min="0" max="100" step="0.01" value={gstPercentage} onChange={setGstPercentage} /><Field label="Sale unit" value={baseUnit} maxLength={20} onChange={setUnit} /><Feedback {...action} /><div className="flex gap-2"><Button primary type="submit" disabled={!baseUnit}>Save billing details</Button><Button onClick={close}>Cancel</Button></div></fieldset></form>}</AdminRightPanel>;
}
export default function CompanyView() {
  const location = useLocation();
  const company = useData("/admin/company-detail");
  const products = useData("/backoffice/products");
  const [editingProduct, setEditingProduct] = useState(null);
  const [search, setSearch] = useState("");
  useEffect(() => {
    if (!company.data || !location.hash) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [company.data, location.hash]);
  return <AdminConsoleLayout title="Setup" activeNav="setup" subtitle="Business identity, taxes and purchase-cost policy." searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search product billing details">
    <Feedback error={company.error || products.error} />
    {company.data && <div className="mb-5 grid gap-4 lg:grid-cols-3"><Panel id="business-identity" title="Business identity"><p className="text-lg font-semibold">{company.data.businessName || "Business name not set"}</p><p className="mt-3 whitespace-pre-line text-sm text-slate-500">{company.data.address || "Add your business address"}</p><p className="mt-3 text-sm">{company.data.email || "No email"}<br />{company.data.phone || "No phone"}</p></Panel><Panel id="tax-invoicing" title="Tax & invoicing"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${company.data.billingEnabled ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{company.data.billingEnabled ? "Live billing enabled" : "Development billing"}</span><p className="mt-4 text-sm">GST: {company.data.gstRegistered ? "Registered" : "Unregistered"}</p><p className="mt-2 text-sm text-slate-500">GSTIN: {company.data.gstin || "Not provided"}<br />Invoice prefix: {company.data.invoicePrefix || "Not set"}</p></Panel><Panel id="purchase-cost-policy" title="Purchase-cost policy"><p className="font-semibold">{{ HIGHEST: "Highest known purchase cost", LATEST: "Latest received purchase cost", AVERAGE: "Weighted average stock cost" }[company.data.costPolicy] || company.data.costPolicy}</p><p className="mt-3 text-sm leading-6 text-slate-500">Sales prices must exceed this cost after discounts.</p><p className="mt-3 text-sm">{products.data?.filter(p => !p.hsnCode).length || 0} products need an HSN code.</p></Panel></div>}
    <Panel title="Billing settings">{company.data ? <Settings initial={company.data} refresh={company.reload} /> : <p>Loading settings…</p>}</Panel>
    <DeliveryChargeSettings />
    <Panel title="Product billing details"><p className="mb-4 text-sm text-slate-600">Set each product’s combined GST rate in Products. Bills split it into CGST + SGST/UTGST or IGST using the place of supply. Product prices exclude GST.</p>
      <Table headers={["Product", "GST rate", "HSN", "Unit", "Action"]}>{products.data?.filter(p => `${p.name} ${p.hsnCode || ""}`.toLowerCase().includes(search.toLowerCase())).map(p => <Metadata key={p.productId} product={p} onEdit={setEditingProduct} />)}</Table>
    </Panel>
    <ProductBillingEditor key={editingProduct?.productId || "closed"} product={editingProduct} close={() => setEditingProduct(null)} refresh={products.reload} />
  </AdminConsoleLayout>;
}
