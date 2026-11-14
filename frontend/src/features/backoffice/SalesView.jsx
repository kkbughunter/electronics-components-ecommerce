import { useState } from "react";
import { Link } from "react-router-dom";
import { getAuthMeta } from "../../core/auth/session";
import AdminConsoleLayout from "../admin/components/AdminConsoleLayout";
import AdminRightPanel from "../admin/components/AdminRightPanel";
import { downloadBill, save } from "./api";
import { Button, Feedback, Field, Panel, StateField, Table } from "./ui";
import { money, useAction, useData, useRequestKey } from "./hooks";

export default function SalesView() {
  const customers = useData("/backoffice/customers");
  const products = useData("/backoffice/products");
  const [customerId, setCustomer] = useState("");
  const [rows, setRows] = useState([]);
  const [productId, setProduct] = useState("");
  const [discount, setDiscount] = useState("0");
  const [reason, setReason] = useState("");
  const [state, setState] = useState("");
  const [address, setAddress] = useState("");
  const [preview, setPreview] = useState(null);
  const [order, setOrder] = useState(null);
  const action = useAction();
  const keyFor = useRequestKey();
  const [saleSequence, setSaleSequence] = useState(0);
  const [saleOpen, setSaleOpen] = useState(true);
  const prefix = getAuthMeta()?.roles?.includes("SUPER_ADMIN") ? "/superadmin" : "/admin";
  const body = { customerId: Number(customerId), items: rows.map(r => ({ productId: r.productId, quantity: Number(r.quantity), unitPrice: Number(r.unitPrice) })), discount: Number(discount), priceChangeReason: reason, placeOfSupply: state || null, deliveryAddress: address || null };
  const fingerprint = JSON.stringify(body);
  const previewCurrent = preview?.fingerprint === fingerprint;
  const buyer = customers.data?.find(c => c.id === Number(customerId));
  async function submit(e) {
    e.preventDefault();
    const request = { ...body, requestKey: keyFor({ ...body, saleSequence }) };
    if (!previewCurrent) {
      const quote = await action.run(() => save("/backoffice/orders/preview", request), "Prices validated. Review the totals below, then create the order.");
      if (quote) setPreview({ quote, fingerprint });
    } else {
      const result = await action.run(() => save("/backoffice/orders", request), "Order created. Stock updated and bill generated.");
      if (result) { setOrder(result); setSaleOpen(false); products.reload(); }
    }
  }
  return <AdminConsoleLayout title="Create sale" activeNav="manualSale" subtitle="Select a customer, agree prices and generate a bill." topActions={<div className="flex items-center gap-3"><Link className="text-sm text-blue-600" to={`${prefix}/business-customers`}>Manage customers</Link>{(!saleOpen && !order) && <Button primary onClick={() => setSaleOpen(true)}>New sale</Button>}</div>}>
    <Feedback {...action} error={action.error || customers.error || products.error} />
    {order ? <Panel title={`Order ${order.orderNumber}`}><p className="mb-4">Total: <strong>{money(order.totalAmount)}</strong>. Payment status: {order.paymentStatus}.</p><div className="flex flex-wrap gap-3"><Button primary disabled={action.busy} onClick={() => action.run(() => downloadBill(order.orderId), "Bill downloaded")}>Download bill PDF</Button><Link className="rounded-lg border p-2 text-sm" to={`${prefix}/orders`}>View orders</Link><Button onClick={() => { setSaleSequence(v => v + 1); setOrder(null); setRows([]); setPreview(null); setDiscount("0"); setReason(""); setCustomer(""); setSaleOpen(true); }}>New sale</Button></div></Panel> : <AdminRightPanel isOpen={saleOpen} title="Create sale" subtitle="Select a customer, agree prices, and generate a bill." busy={action.busy} onClose={() => setSaleOpen(false)}><form onSubmit={submit}><fieldset disabled={action.busy}>
      <Panel title="Customer"><div className="grid gap-4 sm:grid-cols-2"><Field label="Customer (required)" required value={customerId} onChange={v => { setCustomer(v); setState(""); setAddress(""); }} options={(customers.data || []).filter(c => c.active).map(c => ({ value: c.id, label: `${c.businessName || c.firstName} · ${c.phone || "No phone"}` }))} /><StateField label="Place of supply (defaults to customer’s state)" value={state} onChange={setState} /></div>
        {buyer && <p className="my-3 text-sm text-slate-600">{buyer.address || "Please complete the customer’s address."} · State {buyer.stateCode || "missing"} · GSTIN {buyer.gstin || "Unregistered"}</p>}
        <Field label="Delivery address (leave blank to use customer’s address)" multiline maxLength={1000} value={address} onChange={setAddress} />
      </Panel>
      <Panel title="Items"><div className="mb-4 flex items-end gap-3"><div className="min-w-0 flex-1"><Field label="Add product" value={productId} onChange={setProduct} options={(products.data || []).filter(p => !rows.some(r => r.productId === p.productId)).map(p => ({ value: p.productId, label: `${p.name} · ${p.stockQuantity} in stock` }))} /></div><Button disabled={!productId} onClick={() => { const p = products.data.find(p => p.productId === Number(productId)); setRows(v => [...v, { ...p, quantity: 1, unitPrice: p.price }]); setProduct(""); }}>Add item</Button></div>
        <Table headers={["Product", "Qty", "Price / piece (ex GST)", "Line amount", "Action"]}>{rows.map((r, i) => <tr key={r.productId}><td>{r.name}<p className="text-xs text-slate-500">Catalog {money(r.price)} · GST {r.gstPercentage}%<br />{r.minimumCost == null ? "Purchase cost missing — contact superadmin" : `Must exceed ${money(r.minimumCost)} after discounts`}</p></td><td className="min-w-24"><Field label="Quantity" required type="number" min="1" max={r.stockQuantity} step="1" value={r.quantity} onChange={v => setRows(rows.map((row, n) => n === i ? { ...row, quantity: v } : row))} /></td><td className="min-w-36"><Field label="Agreed unit price" required type="number" min="0.01" step="0.01" value={r.unitPrice} onChange={v => setRows(rows.map((row, n) => n === i ? { ...row, unitPrice: v } : row))} /></td><td>{money(Number(r.quantity) * Number(r.unitPrice))}</td><td><Button onClick={() => setRows(rows.filter((_, n) => n !== i))}>Remove</Button></td></tr>)}</Table>
        {!rows.length && <p className="p-4 text-sm text-slate-500">Add at least one product.</p>}
      </Panel>
      <Panel title="Price agreement"><div className="grid gap-4 sm:grid-cols-2"><Field label="Whole-order discount (before GST)" type="number" min="0" step="0.01" value={discount} onChange={setDiscount} /><Field label="Reason for negotiated prices / discount" multiline maxLength={1000} value={reason} onChange={setReason} /></div><p className="mt-3 text-sm text-slate-500">Price changes take effect immediately and notify the superadmin. Discounts are shared proportionally across items; every item must remain above the configured purchase cost.</p></Panel>
      {previewCurrent && <Panel title="Bill totals"><Table headers={["Subtotal", "Discount", "Taxable", "CGST", "SGST / UTGST", "IGST", "Total"]}><tr><td>{money(preview.quote.subtotal)}</td><td>{money(preview.quote.discount)}</td><td>{money(preview.quote.taxable)}</td><td>{money(preview.quote.cgst)}</td><td>{money(Number(preview.quote.sgst) + Number(preview.quote.utgst))}</td><td>{money(preview.quote.igst)}</td><td><strong>{money(preview.quote.total)}</strong></td></tr></Table>{preview.quote.jurisdiction === "ESTIMATED" && <p className="mt-3 text-sm text-amber-700">GST estimate {money(preview.quote.tax)}. Seller state is not configured; the bill will be marked DEVELOPMENT.</p>}</Panel>}
      <Button primary type="submit" disabled={!rows.length || !customerId || action.busy}>{previewCurrent ? "Create order & generate bill" : "Review prices & totals"}</Button>
    </fieldset></form></AdminRightPanel>}
  </AdminConsoleLayout>;
}
