import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AdminConsoleLayout from "../components/AdminConsoleLayout";
import AdminRightPanel from "../components/AdminRightPanel";
import ProductDetailView from "../../product/views/ProductDetailView";
import productApi from "../../../core/api/productApi";
import { productPath } from "../../../core/utils/slug";
import { save } from "../../backoffice/shared/api";
import { money, useAction, useData } from "../../backoffice/shared/hooks";
import { Button, Feedback, Field } from "../../backoffice/shared/ui";
import { calculateProfit } from "../utils/profitCalculator";
import { TABS, attention, stockAfter, tabFrom, updatePayload, validHsn } from "./model";
import TaxPanel from "./TaxPanel";
import VendorsPanel from "./VendorsPanel";
import HistoryPanel from "./HistoryPanel";

function Stat({ label, value, note, tone = "", onClick }) {
  const body = <><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
    <p className={`mt-1 truncate text-lg font-semibold ${tone || "text-slate-900"}`}>{value}</p>
    {note && <p className="mt-0.5 truncate text-xs text-slate-500">{note}</p>}</>;
  const className = "min-w-0 rounded-xl border border-slate-200 bg-white p-3 text-left";
  return onClick ? <button type="button" onClick={onClick} className={`${className} transition hover:border-blue-300 hover:bg-blue-50/40`}>{body}</button> : <div className={className}>{body}</div>;
}

/**
 * Everything about one product on a single page: catalog details and photos, tax and billing,
 * supplier mapping, stock and price history, with quick price / stock / status actions.
 */
export default function ProductWorkspace() {
  const { productId } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = tabFrom(params.get("tab"));
  const details = useData(`/products/${productId}/details`);
  const billing = useData(`/admin/products/${productId}/billing`);
  const policy = useData(`/admin/products/${productId}/profit-policy`);
  const mappings = useData(`/admin/vendor-items/${productId}`);
  const vendors = useData("/admin/vendors");
  const action = useAction();
  const [detailsKey, setDetailsKey] = useState(0);
  const [quick, setQuick] = useState(null);
  const product = details.data;

  const openTab = (key) => setParams((previous) => { const next = new URLSearchParams(previous); if (key === "details") next.delete("tab"); else next.set("tab", key); return next; }, { replace: true });
  const refresh = ({ remountDetails = false } = {}) => {
    details.reload(); billing.reload(); policy.reload(); mappings.reload();
    if (remountDetails) setDetailsKey((value) => value + 1);
  };
  const quickSave = async (patch, message) => {
    const saved = await action.run(() => save(`/products/${productId}`, updatePayload(product, patch), "put"), message);
    if (saved !== null) { setQuick(null); refresh({ remountDetails: true }); }
  };
  const toggleStatus = async () => {
    const activate = product.isActive === false;
    if (!activate && !window.confirm(`Deactivate "${product.name}"? It will be hidden from the store until you activate it again.`)) return;
    const done = await action.run(() => (activate ? productApi.activateProduct(productId) : productApi.deactivateProduct(productId)),
      activate ? "Product activated: it is visible in the store." : "Product deactivated: it is hidden from the store.");
    if (done !== null) refresh({ remountDetails: true });
  };

  const profit = product && policy.data ? calculateProfit({ purchaseCost: policy.data.purchaseCost, sellingPrice: product.price, feePercentage: policy.data.feePercentage }) : null;
  const rows = mappings.data?.items || [];
  const activeVendors = rows.filter((row) => row.active);
  const cheapest = activeVendors.length ? Math.min(...activeVendors.map((row) => Number(row.vendorPrice))) : null;
  const issues = attention({ product, billing: billing.data, mappings: mappings.data ? rows : null, policy: policy.data });
  const unit = billing.data?.baseUnit || "PCS";
  const vendorNames = new Map((vendors.data || []).map((vendor) => [String(vendor.id), vendor.name]));
  const quickStock = quick?.type === "stock" ? stockAfter(product.stockQuantity, quick.mode, quick.quantity) : null;
  const quickProfit = quick?.type === "price" && policy.data ? calculateProfit({ purchaseCost: policy.data.purchaseCost, sellingPrice: quick.price, feePercentage: policy.data.feePercentage }) : null;

  return <AdminConsoleLayout activeNav="products" title={product?.name || "Product"} subtitle={product ? `SKU ${String(product.productId).padStart(4, "0")} · ${product.categoryName || "No category"}` : "Loading product…"}
    topActions={<Link to="/superadmin/products" className="text-sm font-medium text-blue-700">← All products</Link>}>
    <Feedback error={details.error} />
    {!product && !details.error && <p role="status" className="text-sm text-slate-500">Loading product…</p>}
    {product && <>
      <section aria-label="Product summary" className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Status" value={product.isActive === false ? "Inactive" : "Active"} tone={product.isActive === false ? "text-slate-500" : "text-emerald-700"} note={product.isActive === false ? "Hidden from store" : "Visible in store"} />
        <Stat label="Selling price" value={money(product.price)} note={Number(product.maxPrice) > Number(product.price) ? `MRP ${money(product.maxPrice)}` : "excl. GST"} onClick={() => setQuick({ type: "price", price: String(product.price), maxPrice: String(product.maxPrice ?? product.price) })} />
        <Stat label="Est. profit / piece" value={profit ? money(profit.profit) : "…"} tone={profit && profit.profit <= 0 ? "text-rose-600" : "text-emerald-700"} note={policy.data ? `Cost ${money(profit.purchaseCost)} · fee ${Number(policy.data.feePercentage)}%` : ""} />
        <Stat label="Stock" value={`${product.stockQuantity} ${unit}`} tone={product.stockQuantity <= 0 ? "text-rose-600" : product.stockQuantity <= 5 ? "text-amber-600" : ""} note="Click to adjust" onClick={() => setQuick({ type: "stock", mode: "add", quantity: "" })} />
        <Stat label="Tax" value={`GST ${Number(product.gstPercentage)}%`} note={billing.data ? (validHsn(billing.data.hsnCode) ? `HSN ${billing.data.hsnCode}` : "HSN missing") : ""} tone={billing.data && !validHsn(billing.data.hsnCode) ? "text-amber-600" : ""} onClick={() => openTab("tax")} />
        <Stat label="Vendors" value={mappings.data ? `${activeVendors.length} active` : "…"} note={cheapest != null ? `Best ${money(cheapest)} / piece` : "None mapped"} onClick={() => openTab("vendors")} />
      </section>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button onClick={() => setQuick({ type: "price", price: String(product.price), maxPrice: String(product.maxPrice ?? product.price) })}>Change price</Button>
        <Button onClick={() => setQuick({ type: "stock", mode: "add", quantity: "" })}>Adjust stock</Button>
        <Button disabled={action.busy} onClick={toggleStatus}>{product.isActive === false ? "Activate" : "Deactivate"}</Button>
        {product.isActive !== false && <a href={productPath(product)} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">View in store ↗</a>}
      </div>
      {!quick && <Feedback error={action.error} message={action.message} />}

      {issues.length > 0 && <section aria-label="Needs attention" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
        <p className="mb-2 text-sm font-semibold text-amber-900">Needs attention</p>
        <ul className="flex flex-wrap gap-2">{issues.map((issue) => <li key={issue.key}>
          <button type="button" onClick={() => openTab(issue.tab)} className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100">{issue.label} →</button></li>)}</ul>
      </section>}

      <div role="tablist" aria-label="Product sections" className="mb-4 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((item) => <button key={item.key} id={`tab-${item.key}`} role="tab" type="button" aria-selected={tab === item.key} aria-controls="product-tab-panel" onClick={() => openTab(item.key)}
          className={`-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${tab === item.key ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
          {item.label}{item.key === "vendors" && mappings.data ? <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 text-xs text-slate-600">{rows.length}</span> : null}</button>)}
      </div>

      <div id="product-tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "details" && <ProductDetailView key={detailsKey} initialEditMode embedded onSaved={() => refresh()} />}
        {tab === "tax" && (billing.data ? <TaxPanel key={`${product.gstPercentage}-${billing.data.hsnCode}-${billing.data.baseUnit}`} product={product} billing={billing.data} onSaved={() => refresh({ remountDetails: true })} />
          : <Feedback error={billing.error} />)}
        {tab === "vendors" && <VendorsPanel product={product} mappings={mappings} onSaved={() => refresh()} />}
        {tab === "history" && <HistoryPanel productId={productId} vendorNames={vendorNames} />}
      </div>
    </>}

    <AdminRightPanel isOpen={quick?.type === "price"} title="Change price" subtitle={product?.name} busy={action.busy} onClose={() => setQuick(null)}>
      {quick?.type === "price" && <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); quickSave({ price: Number(quick.price), maxPrice: quick.maxPrice === "" ? Number(quick.price) : Number(quick.maxPrice) }, "Price updated."); }}>
        <Field label="Selling price (₹, excl. GST)" type="number" min="0" step="0.01" required autoFocus value={quick.price} onChange={(value) => setQuick((current) => ({ ...current, price: value }))} />
        <Field label="MRP / strike-through price (₹)" type="number" min={quick.price || "0"} step="0.01" value={quick.maxPrice} onChange={(value) => setQuick((current) => ({ ...current, maxPrice: value }))} />
        {quickProfit && <p className={`rounded-lg p-3 text-sm ${quickProfit.profit <= 0 ? "bg-rose-50 text-rose-700" : "bg-slate-50 text-slate-600"}`}>Policy cost {money(quickProfit.purchaseCost)} + fee {money(quickProfit.collectionFee)} → profit <strong>{money(quickProfit.profit)}</strong> per piece.{Number(quick.price) <= quickProfit.purchaseCost && " The price must be above the policy cost."}</p>}
        <Feedback error={action.error} />
        <div className="flex gap-3"><Button primary type="submit" disabled={action.busy || quick.price === ""}>{action.busy ? "Saving…" : "Save price"}</Button><Button onClick={() => setQuick(null)}>Cancel</Button></div>
      </form>}
    </AdminRightPanel>

    <AdminRightPanel isOpen={quick?.type === "stock"} title="Adjust stock" subtitle={product ? `${product.name} · now ${product.stockQuantity} ${unit}` : ""} busy={action.busy} onClose={() => setQuick(null)}>
      {quick?.type === "stock" && <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); if (quickStock !== null) quickSave({ stockQuantity: quickStock }, `Stock is now ${quickStock} ${unit}.`); }}>
        <div role="radiogroup" aria-label="Adjustment" className="grid grid-cols-3 gap-2">
          {[["add", "Add"], ["remove", "Remove"], ["set", "Set to"]].map(([mode, label]) => <button key={mode} type="button" role="radio" aria-checked={quick.mode === mode} onClick={() => setQuick((current) => ({ ...current, mode }))}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold ${quick.mode === mode ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-700"}`}>{label}</button>)}
        </div>
        <Field label={quick.mode === "set" ? "New stock (pieces)" : "Pieces"} type="number" min="0" step="1" required autoFocus value={quick.quantity} onChange={(value) => setQuick((current) => ({ ...current, quantity: value }))} />
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{quick.quantity === "" ? "Enter a quantity." : quickStock === null ? "Stock can't go below zero." : <>New stock: <strong className="text-slate-900">{quickStock} {unit}</strong></>}</p>
        <p className="text-xs text-slate-500">For stock bought from a vendor, receive a purchase order instead so the cost is recorded.</p>
        <Feedback error={action.error} />
        <div className="flex gap-3"><Button primary type="submit" disabled={action.busy || quickStock === null}>{action.busy ? "Saving…" : "Save stock"}</Button><Button onClick={() => setQuick(null)}>Cancel</Button></div>
      </form>}
    </AdminRightPanel>
  </AdminConsoleLayout>;
}
