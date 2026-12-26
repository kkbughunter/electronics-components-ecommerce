import { useState } from "react";
import { Link } from "react-router-dom";
import AdminRightPanel from "../components/AdminRightPanel";
import { save } from "../../backoffice/shared/api";
import { money, useAction, useData } from "../../backoffice/shared/hooks";
import { Button, Feedback, Field, Panel, Table } from "../../backoffice/shared/ui";
import { perPiece } from "./model";

const blank = { vendorId: "", vendorProductName: "", unit: "PCS", piecesPerUnit: "1", unitPrice: "", active: true };

/** The product's supplier mappings: cost per piece against the selling price, add / edit / switch off. */
export default function VendorsPanel({ product, mappings, onSaved }) {
  const vendors = useData("/admin/vendors");
  const action = useAction();
  const [form, setForm] = useState(null);
  const rows = mappings.data?.items || [];
  const cheapest = Math.min(...rows.filter((row) => row.active).map((row) => Number(row.vendorPrice)));
  const mapped = new Set(rows.map((row) => String(row.vendorId)));
  const options = (vendors.data || []).filter((vendor) => vendor.active || mapped.has(String(vendor.id)))
    .filter((vendor) => form?.editing || !mapped.has(String(vendor.id)))
    .map((vendor) => ({ value: String(vendor.id), label: vendor.name }));
  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));

  const write = (vendorId, body, message) => action.run(
    () => save(`/admin/vendors/${vendorId}/products`, { productId: product.productId, ...body }, "put"), message);
  const submit = async (event) => {
    event.preventDefault();
    const saved = await write(form.vendorId, {
      vendorProductName: form.vendorProductName.trim() || null, unit: form.unit.trim().toUpperCase() || "PCS",
      piecesPerUnit: Number(form.piecesPerUnit), unitPrice: Number(form.unitPrice), active: form.active,
    }, form.editing ? "Vendor price updated." : "Vendor added.");
    if (saved) { setForm(null); onSaved(); }
  };
  const toggle = async (row) => {
    const saved = await write(row.vendorId, { vendorProductName: row.vendorProductName || null, unit: row.unit, piecesPerUnit: row.piecesPerUnit, unitPrice: row.unitPrice, active: !row.active },
      row.active ? `${row.vendorName} switched off for this product.` : `${row.vendorName} switched on.`);
    if (saved) onSaved();
  };
  const edit = (row) => setForm({ editing: true, vendorId: String(row.vendorId), vendorProductName: row.vendorProductName || "", unit: row.unit, piecesPerUnit: String(row.piecesPerUnit), unitPrice: String(row.unitPrice), active: row.active });
  const piece = form ? perPiece(form.unitPrice, form.piecesPerUnit) : 0;

  return <Panel>
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-base font-semibold text-slate-900">Vendor mapping</h2>
        <p className="text-sm text-slate-500">Where this product is bought from. Prices exclude GST; margin is the selling price minus the cost per piece.</p></div>
      <div className="flex flex-wrap gap-2">
        <Link to={`/superadmin/vendor-items/${product.productId}`} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">12-month analysis</Link>
        <Link to="/superadmin/purchases/new" className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">New purchase order</Link>
        <Button primary onClick={() => setForm({ ...blank })}>+ Add vendor</Button>
      </div>
    </div>
    <Feedback error={mappings.error || action.error} message={action.message} />
    {!mappings.data && !mappings.error ? <p role="status" className="text-sm text-slate-500">Loading vendors…</p> :
      <Table headers={["Vendor", "Buys as", "Cost / piece", "Margin / piece", "Sold · 12 mo", "Status", ""]}>
        {rows.map((row) => {
          const margin = Number(row.difference);
          const best = row.active && Number(row.vendorPrice) === cheapest && rows.filter((item) => item.active).length > 1;
          return <tr key={row.id} className={row.active ? "" : "text-slate-400"}>
            <td><Link to={`/superadmin/vendors/${row.vendorId}`} className="font-semibold text-blue-700 hover:underline">{row.vendorName}</Link>
              {row.vendorProductName && <p className="text-xs text-slate-500">{row.vendorProductName}</p>}</td>
            <td className="whitespace-nowrap">{money(row.unitPrice)} / {row.unit}<p className="text-xs text-slate-500">{row.piecesPerUnit} pcs per {row.unit}</p></td>
            <td className="whitespace-nowrap font-medium">{money(row.vendorPrice)}{best && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">Cheapest</span>}</td>
            <td className={`whitespace-nowrap font-semibold ${margin < 0 ? "text-rose-600" : "text-emerald-700"}`}>{money(margin)}
              <span className="ml-1 text-xs font-normal text-slate-500">{Number(row.sellingPrice) > 0 ? `${Math.round((margin / Number(row.sellingPrice)) * 100)}%` : ""}</span></td>
            <td>{Number(row.unitsSold || 0).toLocaleString("en-IN")}</td>
            <td><button type="button" role="switch" aria-checked={row.active} aria-label={`${row.vendorName} active`} disabled={action.busy} onClick={() => toggle(row)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition disabled:opacity-50 ${row.active ? "bg-emerald-500" : "bg-slate-300"}`}>
              <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${row.active ? "translate-x-5" : "translate-x-0.5"}`} /></button></td>
            <td><Button onClick={() => edit(row)}>Edit</Button></td>
          </tr>;
        })}
        {!rows.length && <tr><td colSpan={7} className="py-8 text-center text-slate-500">No vendor yet. Add one so purchase orders and cost tracking work for this product.</td></tr>}
      </Table>}

    <AdminRightPanel isOpen={Boolean(form)} title={form?.editing ? "Edit vendor price" : "Add vendor"} subtitle={product.name} busy={action.busy} onClose={() => setForm(null)}>
      {form && <form onSubmit={submit} className="space-y-4">
        <Field label="Vendor" value={form.vendorId} onChange={set("vendorId")} options={options} disabled={form.editing} required emptyLabel={vendors.data ? "Choose a vendor" : "Loading vendors…"} />
        {!form.editing && vendors.data && !options.length && <p className="text-xs text-slate-500">Every active vendor is already mapped. <Link className="text-blue-700" to="/superadmin/vendors">Add a vendor</Link></p>}
        <Field label="Vendor's name for this product (optional)" value={form.vendorProductName} onChange={set("vendorProductName")} maxLength={200} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Purchase unit" value={form.unit} onChange={set("unit")} maxLength={20} required />
          <Field label="Pieces per unit" type="number" min="1" step="1" value={form.piecesPerUnit} onChange={set("piecesPerUnit")} required />
        </div>
        <Field label="Price per purchase unit (₹, excl. GST)" type="number" min="0" step="0.01" value={form.unitPrice} onChange={set("unitPrice")} required />
        {form.unitPrice !== "" && <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">Cost per piece <strong className="text-slate-900">{money(piece)}</strong> · margin at {money(product.price)}: <strong className={product.price - piece < 0 ? "text-rose-600" : "text-emerald-700"}>{money(product.price - piece)}</strong></p>}
        <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.active} onChange={(event) => set("active")(event.target.checked)} /> Active (use for purchase orders and costing)</label>
        <Feedback error={action.error} />
        <div className="flex gap-3"><Button primary type="submit" disabled={action.busy || !form.vendorId}>{action.busy ? "Saving…" : "Save"}</Button><Button onClick={() => setForm(null)}>Cancel</Button></div>
      </form>}
    </AdminRightPanel>
  </Panel>;
}
