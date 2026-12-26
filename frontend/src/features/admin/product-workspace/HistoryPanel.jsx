import { useState } from "react";
import { money, useData } from "../../backoffice/shared/hooks";
import { Feedback, Panel, Table } from "../../backoffice/shared/ui";
import { dateTime, sourceLabel } from "./model";

const LIMIT = 10;

function Section({ title, resource, headers, empty, row }) {
  const [all, setAll] = useState(false);
  const items = resource.data || [];
  return <Panel title={title} className="mb-0!">
    <Feedback error={resource.error} />
    {!resource.data && !resource.error ? <p role="status" className="text-sm text-slate-500">Loading…</p> : <>
      <Table headers={headers}>
        {(all ? items : items.slice(0, LIMIT)).map(row)}
        {!items.length && <tr><td colSpan={headers.length} className="py-6 text-center text-slate-500">{empty}</td></tr>}
      </Table>
      {items.length > LIMIT && <button type="button" onClick={() => setAll(!all)} className="mt-3 text-sm font-medium text-blue-700">{all ? "Show fewer" : `Show all ${items.length}`}</button>}
    </>}
  </Panel>;
}

/** Stock movements, supplier price changes and selling price changes for one product (latest 100 each). */
export default function HistoryPanel({ productId, vendorNames }) {
  const movements = useData(`/admin/products/${productId}/stock-movements`);
  const vendorPrices = useData(`/admin/products/${productId}/vendor-price-history`);
  const sellingPrices = useData(`/admin/products/${productId}/customer-price-history`);
  const change = (from, to) => <>{from == null ? "—" : money(from)} <span aria-hidden="true">→</span><span className="sr-only">to</span> <strong>{money(to)}</strong></>;
  return <div className="space-y-5">
    <Section title="Stock movements" resource={movements} empty="No stock movements yet." headers={["When", "Reason", "Change", "Balance", "Cost"]}
      row={(item) => <tr key={item.id}>
        <td className="whitespace-nowrap">{dateTime(item.createdAt)}</td>
        <td>{sourceLabel(item.source)}{item.restored && <span className="ml-2 text-xs text-slate-500">(restored)</span>}</td>
        <td className={`font-semibold ${item.pieces < 0 ? "text-rose-600" : "text-emerald-700"}`}>{item.pieces > 0 ? "+" : ""}{item.pieces}</td>
        <td>{item.balance}</td>
        <td className="whitespace-nowrap">{item.totalCost == null ? "—" : money(item.totalCost)}{item.estimatedCost && <span className="ml-1 text-xs text-slate-500">(est.)</span>}</td>
      </tr>} />
    <div className="grid gap-5 xl:grid-cols-2">
      <Section title="Vendor price changes" resource={vendorPrices} empty="No vendor price changes yet." headers={["When", "Vendor", "Price per unit"]}
        row={(item) => <tr key={item.id}><td className="whitespace-nowrap">{dateTime(item.changedAt)}</td><td>{vendorNames.get(String(item.vendorId)) || `Vendor #${item.vendorId}`}</td><td className="whitespace-nowrap">{change(item.oldUnitPrice, item.newUnitPrice)}</td></tr>} />
      <Section title="Selling price changes" resource={sellingPrices} empty="No selling price changes yet." headers={["When", "Price"]}
        row={(item) => <tr key={item.id}><td className="whitespace-nowrap">{dateTime(item.changedAt)}</td><td className="whitespace-nowrap">{change(item.oldPrice, item.newPrice)}</td></tr>} />
    </div>
  </div>;
}
