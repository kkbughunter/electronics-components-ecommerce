import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AdminConsoleLayout from "../../admin/components/AdminConsoleLayout";
import AdminRightPanel from "../../admin/components/AdminRightPanel";
import { save } from "../shared/api";
import { Button, Check, Feedback, Field, Panel, Table } from "../shared/ui";
import { money, useAction, useData, useRequestKey } from "../shared/hooks";

function Receiving({ order, products, refresh, isOpen, cancel }) {
  const mappings = useData(`/admin/vendors/${order.vendorId}/products`);
  const legacyUnits = order.items.some(i => i.piecesPerUnit !== 1 || i.unit !== "PCS");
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
  return <AdminRightPanel isOpen={isOpen} title="Receive delivery" subtitle={order.number} busy={action.busy} onClose={cancel}><p className="mb-4 text-sm text-slate-600">Enter only this delivery’s quantities; leave other rows at zero. Enter the received quantity of each component. Stock increases by the received pieces. Posted receipts are permanent.</p><Feedback {...action} error={action.error || mappings.error} />
    <form onSubmit={receive}><fieldset disabled={action.busy} className="space-y-4">
      <Table headers={["Ordered product", "Actual product", "Received qty", ...(legacyUnits ? ["Unit", "Pieces / unit"] : []), "Ordered pieces fulfilled", "Price"]}>{items.map((r, i) => <tr key={r.purchaseOrderItemId}><td className="min-w-40">{r.originalName}<p className="text-xs text-slate-500">{r.remaining} pieces outstanding</p></td><td className="min-w-48"><Field label="Received product" required value={r.productId} onChange={v => update(i, "productId", v)} options={(mappings.data || []).filter(m => m.active).map(m => ({ value: m.productId, label: products.find(p => p.productId === m.productId)?.name || m.vendorProductName || `#${m.productId}` }))} /></td><td className="min-w-24"><Field label="Qty" required type="number" min="0" step="1" value={r.quantity} onChange={v => update(i, "quantity", v)} /></td>{legacyUnits && <><td className="min-w-24"><Field label="Unit" required maxLength={20} value={r.unit} onChange={v => update(i, "unit", v)} /></td><td className="min-w-24"><Field label="Pieces" required type="number" min="1" step="1" value={r.piecesPerUnit} onChange={v => update(i, "piecesPerUnit", v)} /></td></>}<td className="min-w-28"><Field label="Fulfilled pieces" required type="number" min="0" max={r.remaining} step="1" value={r.fulfilledOrderedPieces} onChange={v => update(i, "fulfilledOrderedPieces", v)} /></td><td className="min-w-32"><Field label="Price" required type="number" min="0" step="0.01" value={r.unitPrice} onChange={v => update(i, "unitPrice", v)} /></td></tr>)}</Table>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Supplier bill number" maxLength={100} value={supplierBillNumber} onChange={setBill} /><Field label="Reason for changes / closing balance" multiline maxLength={1000} value={note} onChange={setNote} /></div>
      <Check label="Close the remaining unreceived balance after this receipt" checked={closeRemaining} onChange={setClose} />
      <Button primary type="submit" disabled={!items.some(i => Number(i.quantity) > 0)}>Post receipt & update stock</Button>
    </fieldset></form>
  </AdminRightPanel>;
}
function PurchaseDetails({ id, products, edit }) {
  const details = useData(`/admin/purchase-orders/${id}`);
  const receipts = useData(`/admin/purchase-orders/${id}/receipts`);
  const [closingReason, setClosingReason] = useState("");
  const [receiveOpen, setReceiveOpen] = useState(false);
  const action = useAction();
  const order = details.data;
  const refresh = () => { details.reload(); receipts.reload(); };
  if (!order) return <Feedback error={details.error} message={details.error ? "" : "Loading purchase order…"} />;
  return <><Panel title={`${order.number} · ${order.vendorName}`}><Feedback {...action} error={action.error || details.error || receipts.error} />
    <p className="mb-4 text-sm">Status: <strong>{order.status.replaceAll("_", " ")}</strong> · Expected: {order.expectedDate || "Not set"} · {order.notes}</p>
    <Table headers={["Product", "Qty", "Price / piece", "Total", "Received / ordered"]}>{order.items.map(i => <tr key={i.id}><td>{i.productName}</td><td>{i.orderedPieces}</td><td>{money(Number(i.unitPrice) / i.piecesPerUnit)}</td><td>{money(i.total)}</td><td>{i.fulfilledPieces} / {i.orderedPieces}</td></tr>)}</Table>
    <p className="mt-4 text-right">Delivery: {money(order.deliveryPrice)} · Total: {money(order.total)}</p>
    {["DRAFT", "ORDERED"].includes(order.status) && !order.receiptCount && <div className="mt-4 flex gap-2"><Button onClick={() => edit(order)}>Edit order</Button></div>}
    {["DRAFT", "ORDERED", "PARTIALLY_RECEIVED"].includes(order.status) && <div className="mt-5 flex items-end gap-3"><div className="flex-1"><Field label="Reason to close without further receipts" maxLength={500} value={closingReason} onChange={setClosingReason} /></div><Button disabled={action.busy || !closingReason.trim()} onClick={async () => { if (await action.run(() => save(`/admin/purchase-orders/${id}/close`, { reason: closingReason }), "Purchase order closed")) refresh(); }}>Close order</Button></div>}
  </Panel>
    {["ORDERED", "PARTIALLY_RECEIVED"].includes(order.status) && <><Button primary onClick={() => setReceiveOpen(true)}>Receive delivery</Button><Receiving key={`${id}-${order.version}`} order={order} products={products} refresh={refresh} isOpen={receiveOpen} cancel={() => setReceiveOpen(false)} /></>}
    <Panel title="Receipt history">{receipts.data?.length === 0 && <p className="text-sm text-slate-500">No deliveries received yet.</p>}{receipts.data?.map(r => <details key={r.id} className="mb-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-medium">Receipt #{r.id} · {new Date(r.createdAt).toLocaleString("en-IN")} · Supplier bill {r.supplierBillNumber || "—"}</summary><p className="my-3 text-sm">{r.note}</p><Table headers={["Actual product", "Qty", "Unit", "Stock added", "Unit price", "Total"]}>{r.items.map(i => <tr key={i.id}><td>{i.productName}</td><td>{i.quantity}</td><td>{i.unit}</td><td>{i.receivedPieces} pcs</td><td>{money(i.unitPrice)}</td><td>{money(i.total)}</td></tr>)}</Table></details>)}</Panel>
  </>;
}

export default function PurchaseOrderDetailsView() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const products = useData("/backoffice/products");
  return <AdminConsoleLayout title="Purchase order details" activeNav="purchases" subtitle="Review the order, receive deliveries, and view receipt history." topActions={<Button onClick={() => navigate("/superadmin/purchases")}>Back to purchase orders</Button>}>
    <Feedback error={products.error} />
    <PurchaseDetails key={orderId} id={orderId} products={products.data || []} edit={order => navigate(`/superadmin/purchases/${order.id}/edit`)} />
  </AdminConsoleLayout>;
}
