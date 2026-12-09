import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AdminConsoleLayout from '../../admin/components/AdminConsoleLayout';
import { useData } from '../shared/hooks';
import { Button, Field, Panel, Table } from '../shared/ui';
import { Amount, Metrics, ReportLinks, ReportNote, ReportState } from './ReportShared';
import { count, date, price, totals } from './reportModel';

export default function OrderProfitView() {
  const request = useData('/admin/finance/overall'); const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(''); const [recognition, setRecognition] = useState('');
  const selectedOrder = params.get('order');
  const rows = (request.data?.orders || []).filter(row => (!selectedOrder || String(row.orderId) === selectedOrder) && (!recognition || row.recognition === recognition) && `${row.orderNumber} ${row.buyer || ''} ${row.splits.map(s => s.productName).join(' ')}`.toLowerCase().includes(search.trim().toLowerCase()));
  const total = totals(rows, ['revenue', 'cost', 'profit']);
  return <AdminConsoleLayout activeNav="orderProfit" title="Order Profit" subtitle="Trace each order’s selling prices and costs to its purchase batches.">
    <ReportLinks current="order-profit" /><ReportNote warnings={request.data?.warnings} /><ReportState {...request} />
    {request.data && !request.error && <>
      <Panel><div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <Field label="Search order, customer or item" value={search} onChange={setSearch} />
        <Field label="Sales recognition" value={recognition} onChange={setRecognition} emptyLabel="All orders" options={[{ value: 'PAID', label: 'Paid sales' }, { value: 'UNPAID', label: 'Unpaid (not recognized)' }, { value: 'REVERSED', label: 'Cancelled / returned / refunded' }]} />
        <Button onClick={request.reload}>Refresh report</Button>
      </div>{selectedOrder && <div className="mt-3 flex items-center gap-3 text-sm"><span>Showing order #{selectedOrder}</span><Button onClick={() => setParams({})}>Show all orders</Button></div>}</Panel>
      <Metrics items={[
        ['Sales total', total.revenue, `${count(rows.length)} matching orders`], ['Inventory cost', total.cost, 'Saved batch costs, including unreturned refund losses'],
        ['Gross profit', total.profit, 'Before delivery, payment fees and other expenses'], ['Average gross profit', rows.length ? total.profit == null ? null : total.profit / rows.length : 0, 'Across the matching orders'],
      ]} />
      {!rows.length ? <Panel><p className="py-10 text-center text-slate-500">No matching orders.</p></Panel> : <div className="space-y-3">{rows.map(order => <details key={order.orderId} open={!!selectedOrder} className="rounded-xl border border-slate-200 bg-white">
        <summary className="cursor-pointer p-4 marker:text-blue-600"><span className="inline-grid w-[95%] items-center gap-3 align-middle sm:grid-cols-[2fr_1fr_1fr_1fr]">
          <span><strong className="text-slate-900">{order.orderNumber}</strong><span className="ml-2 rounded bg-slate-100 px-2 py-1 text-xs">{order.recognition}</span><span className="mt-2 block text-xs text-slate-500">{date(order.date)} · {order.buyer || 'Customer not recorded'} · {order.source}</span></span>
          <span className="text-sm"><span className="block text-xs text-slate-500">Sales total</span><Amount value={order.revenue} /></span>
          <span className="text-sm"><span className="block text-xs text-slate-500">Inventory cost</span><Amount value={order.cost} /></span>
          <span className="text-sm font-semibold"><span className="block text-xs font-normal text-slate-500">Gross profit</span><Amount value={order.profit} /></span>
        </span></summary>
        <div className="border-t border-slate-100 p-4">
          <div className="mb-4 flex flex-wrap justify-between gap-2 text-sm"><p>{order.status} · Payment: {order.paymentStatus}</p><Link to={`/superadmin/orders/${order.orderId}`} className="text-blue-700 underline">Open order</Link></div>
          {order.recognition === 'UNPAID' && <p className="mb-3 text-sm text-amber-800">Unpaid order: allocations are shown for tracing stock; revenue, recognized cost and profit are excluded until paid.</p>}
          {order.recognition === 'REVERSED' && <p className="mb-3 text-sm text-amber-800">Reversed sale: revenue is excluded. Inventory cost remains a loss until stock is physically returned.</p>}
          {order.estimated && <p className="mb-3 text-sm text-amber-800">Some historical allocations or costs are estimated / missing. Unknown costs suppress the profit total.</p>}
          <Table headers={['Item', 'Purchase batch / vendor', 'Qty', 'Selling price', 'Purchase price', 'Sales total', 'Cost sold / loss', 'Gross profit']}>
            {order.splits.map((split, index) => <tr key={`${split.batchKey}-${index}`}>
              <td>{split.productName}</td><td><p>{split.batchKey.startsWith('lot-') ? `Batch #${split.batchKey.slice(4)}` : 'Allocation not recorded'}</p><p className="text-xs text-slate-500">{split.vendorName} · {date(split.receivedAt)}</p>{split.purchaseOrderId && <Link to={`/superadmin/purchases/${split.purchaseOrderId}`} className="text-xs text-blue-700 underline">PO #{split.purchaseOrderId}</Link>}</td>
              <td>{count(split.quantity)}</td><td className="whitespace-nowrap">{price(split.unitPrice)}</td><td className="whitespace-nowrap">{price(split.unitCost)}</td><td><Amount value={split.revenue} /></td><td><Amount value={split.cost} /></td><td><Amount value={split.profit} /></td>
            </tr>)}
            <tr className="bg-slate-50 font-semibold"><td colSpan={5}>Order total</td><td><Amount value={order.revenue} /></td><td><Amount value={order.cost} /></td><td><Amount value={order.profit} /></td></tr>
          </Table>
        </div>
      </details>)}</div>}
    </>}
  </AdminConsoleLayout>;
}
