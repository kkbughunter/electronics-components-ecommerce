import { Fragment, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdminConsoleLayout from "../../admin/components/AdminConsoleLayout";
import AdminRightPanel from "../../admin/components/AdminRightPanel";
import { Button, Feedback, Field, Panel, Table } from "../shared/ui";
import { money, useData } from "../shared/hooks";

const price = value => value == null ? "—" : money(value);
export function ItemTable({ items = [], group = "", onEdit }) {
  const groups = group ? items.reduce((result, i) => { const key = group === "vendor" ? i.vendorName : i.productName; (result[key] ||= []).push(i); return result; }, Object.create(null)) : { "": items };
  return <Table headers={["Product", "Vendor", "Vendor price / piece", "Selling price / piece", "Difference / piece", "Units sold · 12 months", "Mapping", ...(onEdit ? ["Action"] : [])]}>
    {Object.entries(groups).map(([name, rows]) => <Fragment key={name}>{name && <tr className="bg-blue-50/60"><td colSpan={onEdit ? 8 : 7} className="font-semibold text-slate-800">{name} <span className="ml-2 text-xs font-normal text-slate-500">{rows.length} mappings</span></td></tr>}{rows.map(i => <tr key={i.id} className="hover:bg-slate-50"><td><Link className="font-semibold text-blue-700 hover:underline" to={`/superadmin/vendor-items/${i.productId}`}>{i.productName || `Product #${i.productId}`}</Link></td><td><Link className="hover:text-blue-700" to={`/superadmin/vendors/${i.vendorId}`}>{i.vendorName}</Link></td><td>{price(i.vendorPrice)}<p className="mt-1 text-xs text-slate-400">{money(i.unitPrice)} / {i.unit} ({i.piecesPerUnit} pcs)</p></td><td>{price(i.sellingPrice)}</td><td className={Number(i.difference) < 0 ? "font-semibold text-rose-600" : "font-semibold text-emerald-700"}>{price(i.difference)}</td><td>{i.unitsSold.toLocaleString("en-IN")}</td><td><span className={`rounded-full px-2.5 py-1 text-xs ${i.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{i.active ? "Active" : "Inactive"}</span></td>{onEdit && <td><Button onClick={() => onEdit(i)}>Edit</Button></td>}</tr>)}</Fragment>)}
    {!items.length && <tr><td colSpan={onEdit ? 8 : 7} className="py-10 text-center text-slate-500">No mapped products match your selection.</td></tr>}
  </Table>;
}
const defaults = { vendor: "", min: "", max: "", sort: "name", group: "product", status: "" };
export default function VendorItemsView() {
  const resource = useData("/admin/vendor-items");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(defaults);
  const [draft, setDraft] = useState(defaults);
  const [open, setOpen] = useState(false);
  const all = resource.data || [];
  const rows = all.filter(i => `${i.productName} ${i.vendorName}`.toLowerCase().includes(search.toLowerCase()) && (!filters.vendor || String(i.vendorId) === filters.vendor) && (filters.min === "" || Number(i.sellingPrice) >= Number(filters.min)) && (filters.max === "" || Number(i.sellingPrice) <= Number(filters.max)) && (!filters.status || String(i.active) === filters.status)).sort((a, b) => filters.sort === "ordered" ? b.unitsSold - a.unitsSold : filters.sort === "difference" ? Number(b.difference) - Number(a.difference) : filters.sort === "selling" ? Number(b.sellingPrice) - Number(a.sellingPrice) : filters.sort === "price" ? Number(a.vendorPrice) - Number(b.vendorPrice) : (a.productName || "").localeCompare(b.productName || ""));
  const change = (key, value) => setDraft(d => ({ ...d, [key]: value }));
  return <AdminConsoleLayout activeNav="vendorItems" title="Vendor items" subtitle="Compare suppliers, selling prices and product demand." searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search products or vendors" topActions={<Button onClick={() => { setDraft(filters); setOpen(true); }}><span className="inline-flex items-center gap-2"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 4h18l-7 8v7l-4 2v-9Z" /></svg>Filters</span></Button>}>
    <Feedback error={resource.error} />
    <div className="mb-5 grid gap-4 sm:grid-cols-3">{[["Mapped products", new Set(all.map(i => i.productId)).size], ["Vendors", new Set(all.map(i => i.vendorId)).size], ["Matching mappings", rows.length]].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p></div>)}</div>
    <Panel title="Product & supplier comparison"><p className="mb-5 text-sm text-slate-500">Prices exclude GST. Difference is selling price minus vendor cost per piece. Sales represent the product across all suppliers.</p>{!resource.data && !resource.error ? <p role="status">Loading vendor items…</p> : <ItemTable items={rows} group={filters.group} />}</Panel>
    <AdminRightPanel isOpen={open} title="Filter vendor items" subtitle="Choose your comparison and apply filters." onClose={() => setOpen(false)}><form className="space-y-5" onSubmit={e => { e.preventDefault(); setFilters(draft); setOpen(false); }}>
      <Field label="Vendor" emptyLabel="All vendors" value={draft.vendor} onChange={v => change("vendor", v)} options={[...new Map(all.map(i => [i.vendorId, { value: i.vendorId, label: i.vendorName }])).values()]} />
      <div className="grid grid-cols-2 gap-3"><Field label="Minimum selling price" type="number" min="0" step="0.01" value={draft.min} onChange={v => change("min", v)} /><Field label="Maximum selling price" type="number" min={draft.min || "0"} step="0.01" value={draft.max} onChange={v => change("max", v)} /></div>
      <Field label="Sort by" value={draft.sort} onChange={v => change("sort", v)} options={[{ value: "name", label: "Product name" }, { value: "price", label: "Lowest vendor price" }, { value: "ordered", label: "Most ordered (units sold)" }, { value: "difference", label: "Largest price difference" }, { value: "selling", label: "Highest selling price" }]} />
      <Field label="Group by" value={draft.group} onChange={v => change("group", v)} options={[{ value: "product", label: "Product" }, { value: "vendor", label: "Vendor" }]} />
      <Field label="Mapping status" emptyLabel="All mappings" value={draft.status} onChange={v => change("status", v)} options={[{ value: "true", label: "Active" }, { value: "false", label: "Inactive" }]} />
      <div className="flex gap-3"><Button primary type="submit">Apply filters</Button><Button onClick={() => { setDraft(defaults); setFilters(defaults); setOpen(false); }}>Reset</Button></div>
    </form></AdminRightPanel>
  </AdminConsoleLayout>;
}

function SalesChart({ months }) {
  const maxUnits = Math.max(1, ...months.map(m => m.unitsSold));
  const maxPrice = Math.max(1, ...months.flatMap(m => [Number(m.vendorPrice), Number(m.sellingPrice)]));
  const x = i => 70 + i * 65;
  const y = value => 250 - Number(value) / maxPrice * 195;
  const series = (key, color) => months.map((m, i) => m[key] == null ? null : <g key={m.month}>{i > 0 && months[i - 1][key] != null && <line x1={x(i - 1)} y1={y(months[i - 1][key])} x2={x(i)} y2={y(m[key])} stroke={color} strokeWidth="2.5" />}<circle cx={x(i)} cy={y(m[key])} r="4" fill={color}><title>{m.month}: {price(m[key])}</title></circle></g>);
  return <div className="overflow-x-auto"><svg viewBox="0 0 870 300" role="img" aria-label="Monthly units sold and average vendor and selling prices" className="min-w-[700px] w-full"><text x="20" y="20" fontSize="11" fill="#64748b">Units sold</text><text x="755" y="20" fontSize="11" fill="#64748b">Price / piece (₹)</text>{[0, .25, .5, .75, 1].map(f => <g key={f}><line x1="45" x2="810" y1={250 - f * 195} y2={250 - f * 195} stroke="#e2e8f0" /><text x="38" y={254 - f * 195} textAnchor="end" fontSize="10" fill="#64748b">{Math.round(maxUnits * f)}</text><text x="818" y={254 - f * 195} fontSize="10" fill="#64748b">{Math.round(maxPrice * f)}</text></g>)}{months.map((m, i) => <g key={m.month}><rect x={x(i) - 15} y={250 - m.unitsSold / maxUnits * 195} width="30" height={m.unitsSold / maxUnits * 195} rx="4" fill="#bfdbfe"><title>{m.month}: {m.unitsSold} units sold</title></rect><text x={x(i)} y="275" textAnchor="middle" fontSize="10" fill="#64748b">{new Date(`${m.month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "2-digit" })}</text></g>)}{series("sellingPrice", "#059669")}{series("vendorPrice", "#7c3aed")}</svg></div>;
}
export function VendorItemDetailView() {
  const { productId } = useParams();
  const [vendor, setVendor] = useState("");
  const resource = useData(`/admin/vendor-items/${productId}${vendor ? `?vendorId=${vendor}` : ""}`);
  const data = resource.data;
  return <AdminConsoleLayout activeNav="vendorItems" title={data?.productName || "Product analysis"} subtitle="Sales trends and supplier price comparison over the last 12 months." topActions={<Link className="text-sm font-medium text-blue-700" to="/superadmin/vendor-items">← All vendor items</Link>}>
    <Feedback error={resource.error} />{!data && !resource.error && <p role="status">Loading product analysis…</p>}{data && <>
      <Panel title="Monthly sales & price history"><div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div className="flex flex-wrap gap-5 text-xs"><span className="text-blue-600">■ Units sold</span><span className="text-emerald-600">● Average selling price</span><span className="text-violet-600">● Average vendor order price</span></div><div className="w-64"><Field label="Vendor price history" emptyLabel="All vendors" value={vendor} onChange={setVendor} options={data.items.map(i => ({ value: i.vendorId, label: i.vendorName }))} /></div></div><SalesChart months={data.months} /><p className="mt-3 text-xs leading-5 text-slate-500">Includes this month and the previous 11 months. Sales include paid orders, excluding cancelled, refunded and returned orders. Prices exclude GST and selling prices are before order discounts. Vendor prices are weighted purchase-order prices per piece, excluding drafts. Missing prices appear as gaps; sales are across all vendors.</p>
      <details className="mt-5"><summary className="cursor-pointer text-sm font-medium text-blue-700">View monthly figures</summary><Table headers={["Month", "Units sold", "Average vendor price", "Average selling price"]}>{data.months.map(m => <tr key={m.month}><td>{m.month}</td><td>{m.unitsSold}</td><td>{price(m.vendorPrice)}</td><td>{price(m.sellingPrice)}</td></tr>)}</Table></details></Panel>
      <Panel title="Current supplier prices"><ItemTable items={data.items} group="vendor" /></Panel>
    </>}
  </AdminConsoleLayout>;
}
