import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminConsoleLayout from '../../admin/components/AdminConsoleLayout';
import { useData } from '../shared/hooks';
import { Button, Field, Panel } from '../shared/ui';
import { Amount, Metrics, ReportLinks, ReportNote, ReportState } from './ReportShared';
import { batchFields, count, date, filterBatches, groupBatches, price, saleBreakdown, sourceLabel, totals } from './reportModel';

function TotalRow({ label, rows }) {
  const total = totals(rows, batchFields);
  return <tr className="bg-slate-100 font-semibold"><th colSpan={4} scope="row" className="p-3 text-left">{label}</th><td>{count(total.receivedQuantity)}</td><td>—</td><td><Amount value={total.purchaseTotal} /></td><td>{count(total.soldQuantity)} sold</td><td><Amount value={total.revenue} /></td><td><Amount value={total.cost} /></td><td><Amount value={total.profit} /></td><td>{count(total.stockQuantity)}</td><td><Amount value={total.stockValue} /></td></tr>;
}

export default function OverallReportView() {
  const request = useData('/admin/finance/overall');
  const [search, setSearch] = useState(''); const [category, setCategory] = useState('');
  const rows = filterBatches(request.data?.batches || [], search, category);
  const total = totals(rows, batchFields);
  const categories = [...new Set((request.data?.batches || []).map(row => row.category))];
  return <AdminConsoleLayout activeNav="overallReport" title="Overall Report" subtitle="Purchases, selling prices, profit and stock — by item and received batch.">
    <ReportLinks current="overall-report" /><ReportNote warnings={request.data?.warnings} />
    <ReportState {...request} />
    {request.data && !request.error && <>
      <Panel><div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <Field label="Search item, vendor or purchase order" value={search} onChange={setSearch} placeholder="e.g. ESP32" />
        <Field label="Category" value={category} onChange={setCategory} emptyLabel="All categories" options={categories.map(value => ({ value, label: value }))} />
        <Button onClick={request.reload}>Refresh report</Button>
      </div></Panel>
      <Metrics items={[
        ['Received purchases', total.purchaseTotal, `${count(total.receivedQuantity)} pieces received`],
        ['Sales total', total.revenue, `${count(total.soldQuantity)} pieces in paid sales`],
        ['Gross profit', total.profit, 'Sales less cost of sold / unreturned refunded stock'],
        ['Current stock value', total.stockValue, `${count(total.stockQuantity)} pieces remaining`],
      ]} />
      <Panel title="Item & purchase batch details">
        <p className="mb-4 text-sm text-slate-500">Totals reflect the current filters. Purchase prices are per piece. Expand a sales breakdown to see its orders.</p>
        {!rows.length ? <p className="py-10 text-center text-slate-500">No matching inventory or sales records.</p> : <div className="max-h-[70vh] overflow-auto rounded-lg border border-slate-200" tabIndex={0} aria-label="Item report, scroll for more columns">
          <table className="min-w-[1500px] w-full text-left text-sm [&_td]:p-3 [&_td]:align-top [&_td]:tabular-nums">
            <thead className="sticky top-0 z-10 bg-slate-800 text-xs text-white"><tr>{['S No', 'Item / batch', 'Vendor', 'Received date', 'P-Qty', 'P-Price', 'Purchase total', 'Sales breakdown', 'Sales total', 'Cost sold / loss', 'Gross profit', 'Current stock', 'Stock value'].map(label => <th key={label} scope="col" className="whitespace-nowrap p-3">{label}</th>)}</tr></thead>
            <tbody>{groupBatches(rows).map(([name, group]) => {
              const itemIds = [...new Set(group.map(row => row.productId))];
              return <Fragment key={name}>
                <tr className="bg-blue-50"><th colSpan={13} scope="rowgroup" className="p-3 text-left font-semibold text-blue-900">{name} <span className="ml-2 text-xs font-normal">{itemIds.length} items · {group.length} batches</span></th></tr>
                {group.map(row => <tr key={row.key} className="border-t border-slate-100 hover:bg-slate-50">
                  <td>{itemIds.indexOf(row.productId) + 1}</td>
                  <td className="min-w-48"><p className="font-medium text-slate-900">{row.item}</p><p className="mt-1 text-xs text-slate-500">{sourceLabel(row.source)}{row.lotId ? ` · Batch #${row.lotId}` : ''}</p>{row.purchaseOrderId && <Link to={`/superadmin/purchases/${row.purchaseOrderId}`} className="text-xs text-blue-700 underline">PO #{row.purchaseOrderId}</Link>}{row.estimated && <p className="mt-1 text-xs text-amber-700">Estimated / incomplete history</p>}</td>
                  <td>{row.vendorName}</td><td className="whitespace-nowrap">{date(row.receivedAt)}</td>
                  <td>{row.source === 'PURCHASE_RECEIPT' ? count(row.receivedQuantity) : <span title="Not a received purchase">—{row.originalQuantity > 0 && <span className="block text-xs text-slate-500">{count(row.originalQuantity)} opening / added</span>}</span>}</td>
                  <td className="whitespace-nowrap">{price(row.purchasePrice)}</td><td><Amount value={row.purchaseTotal} /></td>
                  <td className="min-w-64">{row.sales.length ? <details><summary className="cursor-pointer font-medium text-blue-800">{saleBreakdown(row.sales)}</summary><ul className="mt-2 space-y-2">{row.sales.map((sale, index) => <li key={`${sale.orderId}-${index}`} className="text-xs leading-5"><Link className="text-blue-700 underline" to={`/superadmin/order-profit?order=${sale.orderId}`}>{sale.orderNumber}</Link>: {count(sale.quantity)} × {price(sale.unitPrice)}<span className="block text-slate-500">{date(sale.date)} · {sale.recognition.toLowerCase()}</span></li>)}</ul></details> : '—'}</td>
                  <td><Amount value={row.revenue} /></td><td><Amount value={row.cost} /></td><td className="font-semibold"><Amount value={row.profit} /></td><td>{count(row.stockQuantity)}</td><td><Amount value={row.stockValue} /></td>
                </tr>)}
                <TotalRow label={`${name} subtotal`} rows={group} />
              </Fragment>;
            })}</tbody>
            <tfoot><TotalRow label="Grand total (filtered)" rows={rows} /></tfoot>
          </table>
        </div>}
      </Panel>
    </>}
  </AdminConsoleLayout>;
}
