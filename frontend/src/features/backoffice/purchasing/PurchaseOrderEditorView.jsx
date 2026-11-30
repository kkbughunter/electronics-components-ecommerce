import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AdminConsoleLayout from "../../admin/components/AdminConsoleLayout";
import AdminRightPanel from "../../admin/components/AdminRightPanel";
import { get, save } from "../shared/api";
import { Button, Feedback, Field, Panel, Table } from "../shared/ui";
import { money, useAction, useData, useRequestKey } from "../shared/hooks";

export default function PurchaseOrderEditorView() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const vendors = useData("/admin/vendors");
  const products = useData("/backoffice/products");
  const [initial, setInitial] = useState(null);
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    if (!orderId) return;
    let active = true;
    get(`/admin/purchase-orders/${orderId}`).then(value => { if (active) setInitial(value); })
      .catch(() => { if (active) setLoadError("Unable to load purchase order. Please reload."); });
    return () => { active = false; };
  }, [orderId]);
  return <AdminConsoleLayout activeNav="purchases" title={orderId ? "Update Purchase Order" : "Create Purchase Order"} subtitle="Choose a vendor, add components, and enter quantities and prices per piece.">
    <Feedback error={loadError || vendors.error || products.error} />
    {(!orderId || initial) && vendors.data && products.data ? <Editor key={orderId || "new"} initial={initial} vendors={vendors.data} products={products.data} done={order => navigate(`/superadmin/purchases/${order.id}`)} cancel={() => navigate("/superadmin/purchases")} /> : !loadError && <p>Loading…</p>}
  </AdminConsoleLayout>;
}

function Editor({ initial, vendors, products, done, cancel }) {
  const [vendorId, setVendorId] = useState(String(initial?.vendorId || ""));
  const [items, setItems] = useState(() => (initial?.items || []).map(i => ({ ...i, quantity: i.orderedPieces, unitPrice: Number(i.unitPrice) / i.piecesPerUnit })));
  const [deliveryPrice, setDeliveryPrice] = useState(initial?.deliveryPrice ?? 0);
  const [expectedDate, setExpectedDate] = useState(initial?.expectedDate || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [mappings, setMappings] = useState([]);
  const [mappingReady, setMappingReady] = useState(false);
  const [mappingError, setMappingError] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [mappingProduct, setMappingProduct] = useState(null);
  const [mappingName, setMappingName] = useState("");
  const [mappingPrice, setMappingPrice] = useState("");
  const action = useAction();
  const mapAction = useAction();
  const keyFor = useRequestKey();
  useEffect(() => {
    if (!vendorId) return;
    let active = true;
    get(`/admin/vendors/${vendorId}/products`).then(data => { if (active) { setMappings(data); setMappingReady(true); setMappingError(""); } })
      .catch(() => { if (active) setMappingError("Unable to load vendor items. Select the vendor again or reload."); });
    return () => { active = false; };
  }, [vendorId]);
  const available = products.filter(p => !items.some(i => i.productId === p.productId));
  const mappedIds = new Set(mappings.filter(m => m.active).map(m => m.productId));
  const mapped = available.filter(p => mappedIds.has(p.productId));
  const unmapped = available.filter(p => !mappedIds.has(p.productId));
  const subtotal = items.reduce((sum, i) => sum + Number(i.quantity) * Number(i.unitPrice), 0);
  function add(product, price) {
    setItems(rows => [...rows, { productId: product.productId, productName: product.name, quantity: 1, unitPrice: price }]);
  }
  function update(index, field, value) { setItems(rows => rows.map((r, i) => i === index ? { ...r, [field]: value } : r)); }
  async function submit(e) {
    e.preventDefault();
    const body = { order: { vendorId: Number(vendorId), expectedDate: expectedDate || null, notes, items: items.map(i => ({ productId: i.productId, quantity: Number(i.quantity), unitPrice: Number(i.unitPrice), unit: "PCS", piecesPerUnit: 1 })) }, deliveryPrice: Number(deliveryPrice), markReceived: e.nativeEvent.submitter?.value === "received", version: initial?.version ?? null };
    const result = await action.run(() => save(`/admin/purchase-orders/${initial ? `${initial.id}/place` : "place"}`, { ...body, requestKey: keyFor(body) }, initial ? "put" : "post"));
    if (result) done(result);
  }
  if (initial && (!['DRAFT', 'ORDERED'].includes(initial.status) || initial.receiptCount > 0)) return <Panel><p>This order has been received or closed and cannot be edited.</p><Button onClick={cancel}>Back to purchase orders</Button></Panel>;
  return <><Feedback {...action} error={action.error || mappingError} /><form onSubmit={submit}><fieldset disabled={action.busy} className="space-y-5">
    <Panel title="1. Vendor"><Field label="Vendor" required value={vendorId} options={vendors.filter(v => v.active).map(v => ({ value: v.id, label: v.name }))} onChange={id => { setVendorId(id); setItems([]); setMappings([]); setMappingReady(false); setShowMore(false); setMappingError(""); }} /><div className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Expected delivery" type="date" value={expectedDate} onChange={setExpectedDate} /><Field label="Notes" maxLength={1000} value={notes} onChange={setNotes} /></div></Panel>
    {vendorId && <Panel title="2. Items"><p className="mb-3 text-sm text-slate-500">Prices and quantities are per piece. Changed prices are saved to this vendor when you save the order.</p>
      {!mappingReady ? <p>Loading vendor items…</p> : <><Field label="Mapped vendor items" value="" options={mapped.map(p => { const m = mappings.find(m => m.productId === p.productId); return { value: p.productId, label: `${p.name} · ${money(Number(m.unitPrice) / m.piecesPerUnit)}` }; })} onChange={id => { const p = mapped.find(p => p.productId === Number(id)); if (p) { const m = mappings.find(m => m.productId === p.productId); add(p, (Number(m.unitPrice) / m.piecesPerUnit).toFixed(2)); } }} />
      {!mapped.length && <p className="mt-2 text-sm text-slate-500">No more mapped items. Use Show more to map another component.</p>}
      <div className="my-3"><Button onClick={() => setShowMore(v => !v)}>{showMore ? "Show fewer" : "Show more — other items"}</Button></div>
      {showMore && <Field label="Other items — add to vendor first" value="" options={unmapped.map(p => ({ value: p.productId, label: p.name }))} onChange={id => { const p = unmapped.find(p => p.productId === Number(id)); if (p) { setMappingProduct(p); setMappingName(p.name); setMappingPrice(""); } }} />}</>}
      <Table headers={["Item", "Qty", "Price / piece", "Total", "Action"]}>{items.map((r, i) => <tr key={r.productId}><td>{r.productName}</td><td><Field label={`Quantity for ${r.productName}`} required type="number" min="1" max="2147483647" step="1" value={r.quantity} onChange={v => update(i, "quantity", v)} /></td><td><Field label={`Price for ${r.productName}`} required type="number" min="0" step="0.01" value={r.unitPrice} onChange={v => update(i, "unitPrice", v)} /></td><td>{money(Number(r.quantity) * Number(r.unitPrice))}</td><td><Button onClick={() => setItems(rows => rows.filter((_, n) => n !== i))}>Remove</Button></td></tr>)}</Table>
    </Panel>}
    <Panel title="3. Total"><Field label="Delivery price" required type="number" min="0" step="0.01" value={deliveryPrice} onChange={setDeliveryPrice} /><div className="mt-4 space-y-2 text-right"><p>Items: {money(subtotal)}</p><p>Delivery: {money(deliveryPrice)}</p><p className="text-lg font-semibold">Total: {money(subtotal + Number(deliveryPrice))}</p></div></Panel>
    <div className="flex flex-wrap gap-3"><Button primary type="submit" value="ordered" disabled={!vendorId || !items.length || !mappingReady}>{initial ? "Update Order" : "Create Order"}</Button><Button type="submit" value="received" disabled={!vendorId || !items.length || !mappingReady}>{initial ? "Update & mark as received" : "Create & mark as received"}</Button><Button onClick={cancel}>Cancel</Button></div>
    <p className="text-sm text-slate-500">Marking as received adds each quantity to the existing stock. Receiving 50 when stock is 5 makes 55.</p>
  </fieldset></form>
  <AdminRightPanel isOpen={!!mappingProduct} title="Add item to vendor" subtitle={mappingProduct?.name} busy={mapAction.busy} onClose={() => setMappingProduct(null)}><Feedback {...mapAction} />{mappingProduct && <form onSubmit={async e => { e.preventDefault(); const result = await mapAction.run(() => save(`/admin/vendors/${vendorId}/products`, { productId: mappingProduct.productId, vendorProductName: mappingName, unit: "PCS", piecesPerUnit: 1, unitPrice: Number(mappingPrice), active: true }, "put")); if (result) { setMappings(rows => [...rows.filter(m => m.productId !== result.productId), result]); add(mappingProduct, mappingPrice); setMappingProduct(null); } }}><fieldset disabled={mapAction.busy} className="space-y-4"><Field label="Vendor item name" required maxLength={200} value={mappingName} onChange={setMappingName} /><Field label="Price per piece" required type="number" min="0" step="0.01" value={mappingPrice} onChange={setMappingPrice} /><Button primary type="submit">Save mapping & add item</Button><Button onClick={() => setMappingProduct(null)}>Cancel</Button></fieldset></form>}</AdminRightPanel>
  </>;
}
