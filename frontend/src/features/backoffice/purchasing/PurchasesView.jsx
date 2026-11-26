import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import AdminConsoleLayout from "../../admin/components/AdminConsoleLayout";
import AdminRightPanel from "../../admin/components/AdminRightPanel";
import { get, save } from "../shared/api";
import { Button, Check, Feedback, Field, Pager, Panel, Table } from "../shared/ui";
import { money, useAction, useData, useRequestKey } from "../shared/hooks";

function PurchaseEditor({ initial, vendors, products, done, cancel }) {
  const [vendorId, setVendor] = useState(initial?.vendorId || "");
  const [expectedDate, setDate] = useState(initial?.expectedDate || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [items, setItems] = useState(initial?.items || []);
  const [productId, setProduct] = useState("");
  const [mappings, setMappings] = useState(null);
  const action = useAction();
  const available = (mappings || []).filter(m => m.active && !items.some(i => i.productId === m.productId));
  function update(index, key, value) { setItems(rows => rows.map((r, i) => i === index ? { ...r, [key]: value } : r)); }
  async function loadVendor(id) {
    setVendor(id); setItems([]); setProduct(""); setMappings(null);
    if (id) { const result = await action.run(() => get(`/admin/vendors/${id}/products`), "Vendor products loaded"); if (result) setMappings(result); }
  }
  async function submit(e) {
    e.preventDefault();
    const payload = { vendorId: Number(vendorId), expectedDate: expectedDate || null, notes, items: items.map(i => ({ productId: i.productId, quantity: Number(i.quantity), unit: i.unit, piecesPerUnit: Number(i.piecesPerUnit), unitPrice: Number(i.unitPrice) })) };
    const result = await action.run(() => save(`/admin/purchase-orders${initial?.id ? `/${initial.id}` : ""}`, payload, initial?.id ? "put" : "post"));
    if (result) done(result);
  }
  return <AdminRightPanel isOpen title={initial?.id ? `Edit ${initial.number}` : "New purchase order"} subtitle="Create or edit a vendor purchase order draft." busy={action.busy} onClose={cancel}><Feedback {...action} /><form onSubmit={submit}><fieldset disabled={action.busy} className="space-y-4">
    <div className="grid gap-4 sm:grid-cols-3"><Field label="Vendor" required value={vendorId} onChange={loadVendor} options={vendors.filter(v => v.active).map(v => ({ value: v.id, label: v.name }))} /><Field label="Expected delivery" type="date" value={expectedDate} onChange={setDate} /><Field label="Notes" maxLength={1000} value={notes} onChange={setNotes} /></div>
    {vendorId && !mappings && <Button onClick={async () => { const result = await action.run(() => get(`/admin/vendors/${vendorId}/products`), "Vendor products loaded"); if (result) setMappings(result); }}>Load vendor products</Button>}
    {mappings && <div className="flex items-end gap-3"><div className="flex-1"><Field label="Vendor product" value={productId} onChange={setProduct} options={available.map(m => ({ value: m.productId, label: `${products.find(p => p.productId === m.productId)?.name || m.vendorProductName} · ${money(m.unitPrice)} / ${m.unit}` }))} /></div><Button disabled={!productId} onClick={() => { const m = mappings.find(m => m.productId === Number(productId)); setItems(rows => [...rows, { ...m, productName: products.find(p => p.productId === m.productId)?.name || m.vendorProductName, quantity: 1 }]); setProduct(""); }}>Add item</Button></div>}
    <Table headers={["Product", "Qty", "Unit", "Pieces / unit", "Price / unit", "Total", "Action"]}>{items.map((r, i) => <tr key={r.productId}><td>{r.productName}</td><td className="min-w-24"><Field label="Qty" type="number" min="1" step="1" required value={r.quantity} onChange={v => update(i, "quantity", v)} /></td><td className="min-w-24"><Field label="Unit" required maxLength={20} value={r.unit} onChange={v => update(i, "unit", v)} /></td><td className="min-w-24"><Field label="Pieces" type="number" min="1" step="1" required value={r.piecesPerUnit} onChange={v => update(i, "piecesPerUnit", v)} /></td><td className="min-w-32"><Field label="Price" type="number" min="0" step="0.01" required value={r.unitPrice} onChange={v => update(i, "unitPrice", v)} /></td><td>{money(Number(r.quantity) * Number(r.unitPrice))}</td><td><Button onClick={() => setItems(items.filter((_, n) => n !== i))}>Remove</Button></td></tr>)}</Table>
    <p className="text-right font-semibold">Total: {money(items.reduce((total, r) => total + Number(r.quantity) * Number(r.unitPrice), 0))}</p><div className="flex gap-2"><Button primary type="submit" disabled={!items.length}>Save draft</Button><Button onClick={cancel}>Cancel</Button></div>
  </fieldset></form></AdminRightPanel>;
}
function Receiving({ order, products, refresh, isOpen, cancel }) {
  const mappings = useData(`/admin/vendors/${order.vendorId}/products`);
  const [items, setItems] = useState(order.items.filter(i => i.fulfilledPieces < i.orderedPieces).map(i => ({ purchaseOrderItemId: i.id, productId: i.productId, originalName: i.productName, remaining: i.orderedPieces - i.fulfilledPieces, quantity: 0, unit: i.unit, piecesPerUnit: i.piecesPerUnit, fulfilledOrderedPieces: 0, unitPrice: i.unitPrice })));
  const [note, setNote] = useState("");
  const [supplierBillNumber, setBill] = useState("");
  const [closeRemaining, setClose] = useState(false);
  const action = useAction();
  const keyFor = useRequestKey();
  function update(index, key, value) {
    setItems(rows => rows.map((r, i) => {
      if (i !== index) return r;
      const next = { ...r, [key]: value };
      const original = order.items.find(o => o.id === r.purchaseOrderItemId);
      if ((key === "quantity" || key === "piecesPerUnit" || key === "productId") && Number(next.productId) === original.productId) next.fulfilledOrderedPieces = Number(next.quantity) * Number(next.piecesPerUnit);
      return next;
    }));
  }
  async function receive(e) {
    e.preventDefault();
    const body = { version: order.version, note, supplierBillNumber, closeRemaining, items: items.filter(i => Number(i.quantity) > 0).map(i => ({ purchaseOrderItemId: i.purchaseOrderItemId, productId: Number(i.productId), quantity: Number(i.quantity), unit: i.unit, piecesPerUnit: Number(i.piecesPerUnit), fulfilledOrderedPieces: Number(i.fulfilledOrderedPieces), unitPrice: Number(i.unitPrice) })) };
    if (await action.run(() => save(`/admin/purchase-orders/${order.id}/receipts`, { ...body, requestKey: keyFor(body) }), "Receipt posted and stock updated")) { refresh(); cancel(); }
  }
  return <AdminRightPanel isOpen={isOpen} title="Receive delivery" subtitle={order.number} busy={action.busy} onClose={cancel}><p className="mb-4 text-sm text-slate-600">Enter only this delivery’s quantities; leave other rows at zero. Adjust the actual product, unit and price before posting. Stock increases by quantity × pieces per unit. Posted receipts are permanent.</p><Feedback {...action} error={action.error || mappings.error} />
    <form onSubmit={receive}><fieldset disabled={action.busy} className="space-y-4">
      <Table headers={["Ordered product", "Actual product", "Received qty", "Unit", "Pieces / unit", "Ordered pieces fulfilled", "Actual price / unit"]}>{items.map((r, i) => <tr key={r.purchaseOrderItemId}><td className="min-w-40">{r.originalName}<p className="text-xs text-slate-500">{r.remaining} pieces outstanding</p></td><td className="min-w-48"><Field label="Received product" required value={r.productId} onChange={v => update(i, "productId", v)} options={(mappings.data || []).filter(m => m.active).map(m => ({ value: m.productId, label: products.find(p => p.productId === m.productId)?.name || m.vendorProductName || `#${m.productId}` }))} /></td><td className="min-w-24"><Field label="Qty" required type="number" min="0" step="1" value={r.quantity} onChange={v => update(i, "quantity", v)} /></td><td className="min-w-24"><Field label="Unit" required maxLength={20} value={r.unit} onChange={v => update(i, "unit", v)} /></td><td className="min-w-24"><Field label="Pieces" required type="number" min="1" step="1" value={r.piecesPerUnit} onChange={v => update(i, "piecesPerUnit", v)} /></td><td className="min-w-28"><Field label="Fulfilled pieces" required type="number" min="0" max={r.remaining} step="1" value={r.fulfilledOrderedPieces} onChange={v => update(i, "fulfilledOrderedPieces", v)} /></td><td className="min-w-32"><Field label="Price" required type="number" min="0" step="0.01" value={r.unitPrice} onChange={v => update(i, "unitPrice", v)} /></td></tr>)}</Table>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Supplier bill number" maxLength={100} value={supplierBillNumber} onChange={setBill} /><Field label="Reason for changes / closing balance" multiline maxLength={1000} value={note} onChange={setNote} /></div>
      <Check label="Close the remaining unreceived balance after this receipt" checked={closeRemaining} onChange={setClose} />
      <Button primary type="submit" disabled={!items.some(i => Number(i.quantity) > 0)}>Post receipt & update stock</Button>
    </fieldset></form>
  </AdminRightPanel>;
}
function PurchaseDetails({ id, products, edit, refreshList }) {
  const details = useData(`/admin/purchase-orders/${id}`);
  const receipts = useData(`/admin/purchase-orders/${id}/receipts`);
  const [closingReason, setClosingReason] = useState("");
  const [receiveOpen, setReceiveOpen] = useState(false);
  const action = useAction();
  const order = details.data;
  const refresh = () => { details.reload(); receipts.reload(); refreshList(); };
  if (!order) return <Feedback error={details.error} message="Loading purchase order…" />;
  return <><Panel title={`${order.number} · ${order.vendorName}`}><Feedback {...action} error={action.error || details.error || receipts.error} />
    <p className="mb-4 text-sm">Status: <strong>{order.status.replaceAll("_", " ")}</strong> · Expected: {order.expectedDate || "Not set"} · {order.notes}</p>
    <Table headers={["Product", "Qty", "Unit", "Price", "Total", "Fulfilled / ordered pieces"]}>{order.items.map(i => <tr key={i.id}><td>{i.productName}</td><td>{i.quantity}</td><td>{i.unit} ({i.piecesPerUnit} pcs)</td><td>{money(i.unitPrice)}</td><td>{money(i.total)}</td><td>{i.fulfilledPieces} / {i.orderedPieces}</td></tr>)}</Table>
    {order.status === "DRAFT" && <div className="mt-4 flex gap-2"><Button onClick={() => edit(order)}>Edit draft</Button><Button primary disabled={action.busy} onClick={async () => { if (await action.run(() => save(`/admin/purchase-orders/${id}/submit`, {}), "Purchase order submitted")) refresh(); }}>Submit purchase order</Button></div>}
    {["DRAFT", "ORDERED", "PARTIALLY_RECEIVED"].includes(order.status) && <div className="mt-5 flex items-end gap-3"><div className="flex-1"><Field label="Reason to close without further receipts" maxLength={500} value={closingReason} onChange={setClosingReason} /></div><Button disabled={action.busy || !closingReason.trim()} onClick={async () => { if (await action.run(() => save(`/admin/purchase-orders/${id}/close`, { reason: closingReason }), "Purchase order closed")) refresh(); }}>Close order</Button></div>}
  </Panel>
    {["ORDERED", "PARTIALLY_RECEIVED"].includes(order.status) && <><Button primary onClick={() => setReceiveOpen(true)}>Receive delivery</Button><Receiving key={`${id}-${order.version}`} order={order} products={products} refresh={refresh} isOpen={receiveOpen} cancel={() => setReceiveOpen(false)} /></>}
    <Panel title="Receipt history">{receipts.data?.length === 0 && <p className="text-sm text-slate-500">No deliveries received yet.</p>}{receipts.data?.map(r => <details key={r.id} className="mb-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-medium">Receipt #{r.id} · {new Date(r.createdAt).toLocaleString("en-IN")} · Supplier bill {r.supplierBillNumber || "—"}</summary><p className="my-3 text-sm">{r.note}</p><Table headers={["Actual product", "Qty", "Unit", "Stock added", "Unit price", "Total"]}>{r.items.map(i => <tr key={i.id}><td>{i.productName}</td><td>{i.quantity}</td><td>{i.unit}</td><td>{i.receivedPieces} pcs</td><td>{money(i.unitPrice)}</td><td>{money(i.total)}</td></tr>)}</Table></details>)}</Panel>
  </>;
}
export default function PurchasesView() {
  const [page, setPage] = useState(0);
  const orders = useData(`/admin/purchase-orders?page=${page}`);
  const vendors = useData("/admin/vendors");
  const products = useData("/backoffice/products");
  const [editor, setEditor] = useState(null);
  const [searchParams] = useSearchParams();
  const [selected, setSelected] = useState(() => Number(searchParams.get("orderId")) || null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [revision, setRevision] = useState(0);
  return <AdminConsoleLayout title="Purchase orders" activeNav="purchases" subtitle="Order from vendors and receive stock in partial deliveries." searchValue={search} onSearchChange={setSearch} searchPlaceholder="Search orders on this page" topActions={<Button primary onClick={() => { setEditor({}); setSelected(null); }}>Create purchase order</Button>}>
    <Feedback error={orders.error || vendors.error || products.error} />
    {editor && <PurchaseEditor key={editor.id || "new"} initial={editor} vendors={vendors.data || []} products={products.data || []} cancel={() => setEditor(null)} done={order => { setEditor(null); setSelected(order.id); setRevision(v => v + 1); orders.reload(); }} />}
    <div className="mb-5 grid gap-3 sm:grid-cols-3">{[["Total purchase orders", orders.data?.totalElements || 0], ["Open on this page", orders.data?.content.filter(o => ["DRAFT", "ORDERED", "PARTIALLY_RECEIVED"].includes(o.status)).length || 0], ["Order value on this page", money(orders.data?.content.reduce((sum, o) => sum + Number(o.total), 0))]].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-xs uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}</div>
    <Panel><div className="mb-4 flex flex-wrap gap-2">{["", "DRAFT", "ORDERED", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"].map(value => <button type="button" key={value} onClick={() => setStatus(value)} className={`rounded-full px-3 py-2 text-xs font-medium ${status === value ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"}`}>{value.replaceAll("_", " ") || "All statuses"}</button>)}</div><Table headers={["Purchase order", "Vendor", "Status", "Expected", "Ordered total", "Action"]}>{orders.data?.content.filter(o => (!status || o.status === status) && `${o.number} ${o.vendorName}`.toLowerCase().includes(search.toLowerCase())).map(o => <tr key={o.id}><td>{o.number}</td><td>{o.vendorName}</td><td><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${o.status === "RECEIVED" ? "bg-emerald-50 text-emerald-700" : o.status === "DRAFT" || o.status === "CLOSED" ? "bg-slate-100 text-slate-600" : "bg-blue-50 text-blue-700"}`}>{o.status.replaceAll("_", " ")}</span></td><td>{o.expectedDate || "—"}</td><td>{money(o.total)}</td><td><Button onClick={() => { setSelected(o.id); setEditor(null); }}>Open</Button></td></tr>)}</Table>{orders.data?.content.filter(o => (!status || o.status === status) && `${o.number} ${o.vendorName}`.toLowerCase().includes(search.toLowerCase())).length === 0 && <p className="p-4 text-sm text-slate-500">No purchase orders match on this page.</p>}<Pager page={page} data={orders.data} onChange={setPage} /></Panel>
    {selected && !editor && <PurchaseDetails key={`${selected}-${revision}`} id={selected} products={products.data || []} edit={setEditor} refreshList={orders.reload} />}
  </AdminConsoleLayout>;
}
