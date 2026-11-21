import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import AdminConsoleLayout from "../admin/components/AdminConsoleLayout";
import AdminRightPanel from "../admin/components/AdminRightPanel";
import { save } from "./api";
import { Button, Check, Feedback, Field, Panel, StateField, Table } from "./ui";
import { useAction, useData } from "./hooks";
import productApi from "../../core/api/productApi";

const DELIVERY_SLABS=[0.5,1,1.5,2,2.5,3];
function CheckoutDeliverySettings({ company, refresh }) {
  const rates=useData("/admin/delivery-rates"),action=useAction();
  const [collect,setCollect]=useState(company.collectPaymentFee),[percentage,setPercentage]=useState(String(company.paymentFeePercentage??2)),[rows,setRows]=useState([]);
  useEffect(()=>{
    // The API response becomes the editable draft whenever it is refreshed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if(rates.data)setRows(rates.data.map(r=>({...r,amount:String(r.amount)})));
  },[rates.data]);
  const codes=[...new Set(rows.map(r=>r.stateCode))];
  const update=(code,slab,amount)=>setRows(all=>all.map(r=>r.stateCode===code&&Number(r.maxWeightKg)===slab?{...r,amount}:r));
  return <Panel title="Checkout fee & India delivery"><form className="space-y-5" onSubmit={async e=>{e.preventDefault();if(await action.run(async()=>{await save("/admin/payment-fee-policy",{collectPaymentFee:collect,paymentFeePercentage:Number(percentage)},"put");await save("/admin/delivery-rates",rows.map(r=>({stateCode:r.stateCode,maxWeightKg:Number(r.maxWeightKg),amount:Number(r.amount)})),"put");return true;})){refresh();rates.reload();}}}>
    <Feedback {...action}/><div className="grid gap-4 sm:grid-cols-2"><Check label="Collect payment fee from customer at checkout" checked={collect} onChange={setCollect}/><Field label="Common payment fee %" type="number" min="0" max="100" step="0.01" value={percentage} onChange={setPercentage}/></div><p className="text-sm text-slate-600">Disabled means the fee is hidden and not charged. Profit estimates still account for the configured percentage.</p>
    <div className="max-h-[32rem] overflow-auto"><table className="min-w-full text-sm"><thead className="sticky top-0 bg-white"><tr><th className="p-2 text-left">State code</th>{DELIVERY_SLABS.map(s=><th key={s} className="p-2">{s} kg</th>)}</tr></thead><tbody>{codes.map(code=><tr key={code} className="border-t"><td className="p-2 font-semibold">{code}{code==="33"?" · Tamil Nadu":""}</td>{DELIVERY_SLABS.map(s=>{const row=rows.find(r=>r.stateCode===code&&Number(r.maxWeightKg)===s);return <td key={s} className="p-1"><input aria-label={`${code} ${s} kg delivery price`} className="w-24 rounded border p-2" type="number" min="0" step="0.01" required value={row?.amount??""} onChange={e=>update(code,s,e.target.value)}/></td>;})}</tr>)}</tbody></table></div>
    <Button primary type="submit" disabled={!rows.length}>Save checkout and delivery settings</Button>
  </form></Panel>;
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
    {company.data && <CheckoutDeliverySettings company={company.data} refresh={company.reload} />}
    <Panel title="Product billing details"><p className="mb-4 text-sm text-slate-600">Set each product’s combined GST rate in Products. Bills split it into CGST + SGST/UTGST or IGST using the place of supply. Product prices exclude GST.</p>
      <Table headers={["Product", "GST rate", "HSN", "Unit", "Action"]}>{products.data?.filter(p => `${p.name} ${p.hsnCode || ""}`.toLowerCase().includes(search.toLowerCase())).map(p => <Metadata key={p.productId} product={p} onEdit={setEditingProduct} />)}</Table>
    </Panel>
    <ProductBillingEditor key={editingProduct?.productId || "closed"} product={editingProduct} close={() => setEditingProduct(null)} refresh={products.reload} />
  </AdminConsoleLayout>;
}
