import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminConsoleLayout from '../../admin/components/AdminConsoleLayout';
import { get, save } from '../shared/api';
import { useAction, useRequestKey } from '../shared/hooks';
import { Button, Feedback, Field, Panel, Table } from '../shared/ui';
import getApiErrorMessage from '../../../core/utils/apiError';
import { todayInIndia, financeMoney as money, entryPayload, openingPayload } from './financeModel';

const emptyEntry = () => ({ date: todayInIndia(), category: 'SHIPPING', amount: '', reference: '', description: '', orderId: '' });
const emptyBatch = () => ({ quantity: '', unitCost: '', reference: '' });

function Metric({ label, value, note, accent }) {
  return <article className={`rounded-xl border p-5 ${accent ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-white'}`}>
    <p className="text-sm text-slate-600">{label}</p><p className={`mt-2 text-2xl font-semibold ${value != null && Number(value) < 0 ? 'text-rose-700' : 'text-slate-900'}`}>{money(value)}</p>
    <p className="mt-2 text-xs text-slate-500">{note}</p>
  </article>;
}

function JournalForm({ categories, onSaved }) {
  const [form, setForm] = useState(emptyEntry); const action = useAction(); const requestKey = useRequestKey();
  const field = key => ({ value: form[key], onChange: value => setForm(f => ({ ...f, [key]: value })) });
  const category = categories.find(c => c.value === form.category);
  async function submit(event) {
    event.preventDefault(); if (action.busy) return;
    const result = await action.run(async () => { const payload = entryPayload(form); return save('/admin/finance/entries', { ...payload, requestKey: requestKey(payload) }); }, 'Entry saved.');
    if (result) { setForm(emptyEntry()); onSaved(); }
  }
  return <Panel title="Record income or expense"><form onSubmit={submit}>
    <p className="mb-4 text-sm text-slate-600">App sales and reported gateway charges are included automatically. Record other transactions here once. Record courier wallet top-ups as cash only, and actual delivery charges as expenses when used.</p>
    <fieldset disabled={action.busy} className="grid gap-4 md:grid-cols-3">
      <Field label="Entry date" type="date" min="2000-01-01" max={todayInIndia()} required {...field('date')} />
      <Field label="Category" required options={categories} {...field('category')} />
      <Field label="Amount (₹)" inputMode="decimal" placeholder="65.00" required {...field('amount')} />
      <Field label="Bill / transaction reference" maxLength={200} required {...field('reference')} />
      <Field label="Description" maxLength={500} required {...field('description')} />
      <Field label="Linked order ID (optional)" inputMode="numeric" {...field('orderId')} />
    </fieldset>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">{category?.profitEffect === 0 ? 'Cash only — excluded from profit.' : category?.profitEffect === 1 ? 'Adds to other income.' : 'Deducted from profit.'}</p><Button primary type="submit" disabled={action.busy}>Save entry</Button></div>
    <Feedback {...action} />
  </form></Panel>;
}

function OpeningEditor({ product, close, onSaved }) {
  const [rows, setRows] = useState([emptyBatch()]); const [reason, setReason] = useState(''); const action = useAction();
  const change = (index, key, value) => setRows(items => items.map((item, i) => i === index ? { ...item, [key]: value } : item));
  async function submit(event) {
    event.preventDefault(); if (action.busy) return;
    const result = await action.run(() => save(`/admin/finance/opening-batches/${product.productId}`, openingPayload(product.quantity, rows, reason), 'put'), 'Opening batches saved.');
    if (result) onSaved();
  }
  return <Panel title={`Opening batches: ${product.name}`}><form onSubmit={submit}>
    <p className="mb-4 text-sm text-slate-600">Split the existing {product.quantity} pieces by their original purchase prices. This does not add stock. Once a sale consumes a batch, its historical cost cannot be rewritten.</p>
    <fieldset disabled={action.busy} className="space-y-3">{rows.map((row, index) => <div key={index} className="grid items-end gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-4">
      <Field label={`Batch ${index + 1} quantity`} inputMode="numeric" required value={row.quantity} onChange={v => change(index, 'quantity', v)} />
      <Field label={`Batch ${index + 1} cost per piece (₹)`} inputMode="decimal" required value={row.unitCost} onChange={v => change(index, 'unitCost', v)} />
      <Field label={`Batch ${index + 1} supplier / bill`} required maxLength={200} value={row.reference} onChange={v => change(index, 'reference', v)} />
      <Button disabled={rows.length === 1} onClick={() => setRows(items => items.filter((_, i) => i !== index))}>Remove batch {index + 1}</Button>
    </div>)}
      <Button disabled={rows.length >= 100} onClick={() => setRows(items => [...items, emptyBatch()])}>Add batch</Button>
      <Field label="Reconciliation reason" required maxLength={250} value={reason} onChange={setReason} />
    </fieldset>
    <p className="my-3 text-sm text-slate-600">Entered {rows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0)} / {product.quantity} pieces</p>
    <div className="flex gap-2"><Button primary type="submit" disabled={action.busy}>Save opening batches</Button><Button disabled={action.busy} onClick={close}>Cancel</Button></div><Feedback {...action} />
  </form></Panel>;
}

function Journal({ entries, categories, onSaved }) {
  const [voidId, setVoidId] = useState(null); const [reason, setReason] = useState(''); const action = useAction();
  async function voidEntry(event) {
    event.preventDefault(); if (action.busy) return;
    if (await action.run(() => save(`/admin/finance/entries/${voidId}/void`, { reason }), 'Entry voided; audit record retained.')) { setVoidId(null); setReason(''); onSaved(); }
  }
  return <Panel title="Income and expense journal">
    <p className="mb-4 text-sm text-slate-600">Entries use their transaction dates. Correct mistakes by voiding an entry with a reason and adding a replacement.</p>
    {!entries.length ? <p className="py-6 text-center text-slate-500">No entries in this date range.</p> : <Table headers={['Date', 'Category / reference', 'Description', 'Amount', 'Status']}>
      {entries.map(e => <tr key={e.id} className={e.voidedAt ? 'text-slate-400' : ''}><td className="whitespace-nowrap">{e.entryDate}</td><td><p>{categories.find(c => c.value === e.category)?.label || e.category}</p><p className="text-xs text-slate-500">{e.reference}</p>{e.orderId && <Link className="text-blue-700" to={`/superadmin/orders/${e.orderId}`}>Order #{e.orderId}</Link>}</td><td className="max-w-sm break-words">{e.description}</td><td className="whitespace-nowrap">{money(e.amount)}</td><td>{e.voidedAt ? <span title={e.voidReason}>Voided: {e.voidReason}</span> : <Button onClick={() => { setVoidId(e.id); setReason(''); }}>Void #{e.id}</Button>}</td></tr>)}
    </Table>}
    {voidId && <form onSubmit={voidEntry} className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4"><p className="mb-3 text-sm">Void entry #{voidId}? It will stay visible in the audit trail and be excluded from totals.</p><Field label="Void reason" required maxLength={500} value={reason} onChange={setReason} disabled={action.busy} /><div className="mt-3 flex gap-2"><Button type="submit" primary disabled={action.busy}>Confirm void</Button><Button disabled={action.busy} onClick={() => setVoidId(null)}>Keep entry</Button></div></form>}
    <Feedback {...action} />
  </Panel>;
}

export default function FinanceView() {
  const today = todayInIndia(); const [dates, setDates] = useState({ from: `${today.slice(0, 7)}-01`, to: today });
  const [range, setRange] = useState(dates); const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({ data: null, error: '', loading: true }); const [filterError, setFilterError] = useState('');
  const [tab, setTab] = useState('overview'); const [search, setSearch] = useState(''); const [opening, setOpening] = useState(null);
  const openingRef = useRef(null);
  const reload = () => setRevision(v => v + 1);
  useEffect(() => {
    let active = true;
    get(`/admin/finance?from=${range.from}&to=${range.to}`).then(data => { if (active) setResult({ data, error: '', loading: false }); })
      .catch(e => { if (active) setResult({ data: null, error: getApiErrorMessage(e, 'Unable to load finance.'), loading: false }); });
    return () => { active = false; };
  }, [range, revision]);
  const refresh = () => { setResult({ data: null, error: '', loading: true }); reload(); };
  function applyRange(e) { e.preventDefault(); if (!dates.from || !dates.to || dates.from > dates.to) { setFilterError('Choose a valid date range.'); return; } setFilterError(''); setResult({ data: null, error: '', loading: true }); setRange({ ...dates }); }
  const data = result.data;
  return <AdminConsoleLayout activeNav="finance" title="Finance" subtitle="Profit, income, expenses and stock in one place.">
    <Panel><form onSubmit={applyRange} className="flex flex-wrap items-end gap-3"><Field label="From" type="date" required min="2000-01-01" max={today} value={dates.from} onChange={from => setDates(d => ({ ...d, from }))} /><Field label="To" type="date" required min={dates.from} max={today} value={dates.to} onChange={to => setDates(d => ({ ...d, to }))} /><Button primary type="submit">Apply dates</Button><Button onClick={refresh}>Refresh</Button></form><Feedback error={filterError || result.error} />
      <p className="mt-4 text-sm text-slate-600">Sales use order dates and current payment / return status. Other entries use transaction dates. Stock shows current quantities. Figures can change when old orders are paid, cancelled or returned.</p>
    </Panel>
    <div className="mb-5 flex flex-wrap gap-2" aria-label="Finance views">{[['overview', 'Profit & loss'], ['journal', 'Income & expenses'], ['stock', 'Stock batches']].map(([key, label]) => <Button key={key} primary={tab === key} aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</Button>)}</div>
    {result.loading && <p role="status" className="p-6 text-slate-500">Loading finance…</p>}
    {data && <>
      {(data.missingCostLines > 0 || data.estimatedCostLines > 0 || data.gatewayFeesToVerify > 0) && <div role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><strong>Review before relying on this result.</strong>{data.missingCostLines > 0 && <p>{data.missingCostLines} cost or stock-return records are missing. Net profit is withheld.</p>}{data.estimatedCostLines > 0 && <p>{data.estimatedCostLines} costs use older valuation estimates. The result is provisional.</p>}{data.gatewayFeesToVerify > 0 && <p>{data.gatewayFeesToVerify} orders have missing or zero reported gateway charges. Verify the provider statement and add any unrecorded fees.</p>}</div>}
      {tab === 'overview' && <>
        <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Sales revenue" value={data.salesRevenue} note={`${data.paidOrders} paid orders · excludes sales GST`} /><Metric label="Cost of goods sold / lost" value={data.inventoryCost} note="Highest purchase cost consumed first; known costs only" /><Metric label="Operating expenses + gateway" value={Number(data.operatingExpenses) + Number(data.gatewayCharges) + Number(data.stockAdjustmentLoss)} note="Includes stock adjustment losses" /><Metric accent label="Net profit / loss" value={data.netProfit} note={data.estimatedCostLines || data.gatewayFeesToVerify ? 'Provisional · review the notes above' : 'After recorded income, expenses and stock costs'} /></div>
        <div className="grid gap-5 lg:grid-cols-2"><Panel title="Profit calculation"><dl className="space-y-3 text-sm">{[['Sales revenue (including delivery collected)', data.salesRevenue], ['Less: inventory cost', data.inventoryCost], ['Gross profit', data.grossProfit], ['Add: other income', data.otherIncome], ['Less: operating expenses', data.operatingExpenses], ['Less: reported gateway charges, including tax', data.gatewayCharges], ['Less: stock adjustment losses', data.stockAdjustmentLoss], ['Net profit / loss', data.netProfit]].map(([label, value]) => <div key={label} className="flex justify-between gap-3 border-b border-slate-100 pb-2"><dt>{label}</dt><dd className="whitespace-nowrap font-medium">{money(value)}</dd></div>)}</dl></Panel>
          <Panel title="Stock and outstanding orders"><dl className="space-y-4 text-sm"><div><dt className="text-slate-500">Current stock value</dt><dd className="mt-1 text-xl font-semibold">{money(data.stockValue)}</dd><p className="mt-1 text-xs text-slate-500">{data.estimatedStockProducts} products have estimated costs; {data.stockProductsMissingCost} need cost or stock reconciliation.</p></div><div><dt className="text-slate-500">Unpaid committed orders</dt><dd>{data.unpaidOrders} orders · {money(data.unpaidOrderValue)}</dd><p className="text-xs text-slate-500">Excluded from revenue and sold-stock costs until paid.</p></div><div><dt className="text-slate-500">Delivery collected in paid orders</dt><dd>{money(data.shippingCollected)}</dd></div><div><dt className="text-slate-500">Customer payment-fee recovery included in revenue</dt><dd>{money(data.customerFeeRecovery)}</dd></div><div><dt className="text-slate-500">Sales GST excluded from revenue</dt><dd>{money(data.salesTax)}</dd></div></dl></Panel></div>
        <Panel title="Sales and cost breakdown"><p className="mb-4 text-sm text-slate-600">Cancelled and refunded sales contribute no revenue. If goods have not returned to stock, their cost remains a loss. Retained gateway fees remain an expense.</p>{!data.sales.length ? <p className="py-4 text-slate-500">No orders in this date range.</p> : <Table headers={['Order / date', 'Status', 'Revenue', 'Inventory cost', 'Gateway charges', 'Gross profit']}>
          {data.sales.map(s => <tr key={s.orderId}><td><Link className="text-blue-700" to={`/superadmin/orders/${s.orderId}`}>{s.orderNumber}</Link><p className="text-xs text-slate-500">{s.date}</p></td><td>{s.status}<p className="text-xs text-slate-500">{s.paymentStatus}{s.estimatedCost ? ' · Estimated cost' : ''}</p></td><td>{money(s.revenue)}</td><td>{money(s.cost)}</td><td>{money(s.gatewayCharges)}</td><td>{money(s.grossProfit)}</td></tr>)}
        </Table>}</Panel>
        <p className="mb-5 text-xs leading-relaxed text-slate-500">Management figures use purchase costs as entered and do not calculate input-tax credits. This is not a bank balance or a statutory accounting ledger. Purchase payments, owner capital, withdrawals and wallet top-ups are excluded from profit. Add delivery, packaging and other expenses to complete your result.</p>
      </>}
      {tab === 'journal' && <><JournalForm categories={data.categories} onSaved={refresh} /><div className="mb-5 grid gap-4 sm:grid-cols-2"><Metric label="Journal inflows" value={data.journalCashIn} note="Manual entries only; excludes app sales" /><Metric label="Journal outflows" value={data.journalCashOut} note="Includes cash-only movements and wallet top-ups; not a bank balance" /></div><Journal entries={data.entries} categories={data.categories} onSaved={refresh} /></>}
      {tab === 'stock' && <>
        <div ref={openingRef}>{opening && <OpeningEditor key={opening.productId} product={opening} close={() => setOpening(null)} onSaved={() => { setOpening(null); refresh(); }} />}</div>
        <Panel title="Current stock by purchase batch"><p className="mb-4 text-sm text-slate-600">Sales consume the highest purchase cost first. Equal costs use the oldest batch first. Add new purchased stock through <Link className="text-blue-700 underline" to="/superadmin/purchases">Purchase orders</Link>. Opening batches only split stock that already exists.</p><Field label="Search stock" value={search} onChange={setSearch} />
          <div className="mt-4"><Table headers={['Product', 'Available', 'Stock value', 'Purchase batches']}>
            {data.stock.filter(p => p.name.toLowerCase().includes(search.toLowerCase())).map(p => <tr key={p.productId}><td><strong>{p.name}</strong>{p.estimated && <p className="text-xs text-amber-700">Estimated opening cost</p>}{p.canSetOpeningBatches && <div className="mt-2"><Button onClick={() => { setOpening(p); setTimeout(() => openingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); }}>Set opening batches</Button></div>}</td><td>{p.quantity}</td><td className="whitespace-nowrap">{money(p.value)}</td><td><details><summary className="cursor-pointer text-blue-700">{p.batches.length ? `${p.batches.length} batches` : 'Opening cost details'}</summary>{!p.batches.length ? <p className="mt-2 text-xs text-slate-500">Original batches are not recorded. Existing valuation is provisional until reconciled.</p> : <ul className="mt-2 space-y-2 text-xs">{p.batches.map(b => <li key={b.id} className="rounded bg-slate-50 p-2"><strong>{b.remainingQuantity} / {b.originalQuantity} pcs · {b.unitCost == null ? 'Cost needed' : `₹${Number(b.unitCost).toLocaleString('en-IN', { maximumFractionDigits: 4 })} each`}</strong><p className="mt-1 break-all text-slate-500">{b.reference}</p>{b.purchaseOrderId && <Link className="text-blue-700" to={`/superadmin/purchases/${b.purchaseOrderId}`}>Purchase #{b.purchaseOrderId}</Link>}{b.estimatedCost && <span className="ml-2 text-amber-700">Estimated</span>}</li>)}</ul>}</details></td></tr>)}
          </Table>{!data.stock.length && <p className="py-6 text-center text-slate-500">No products yet.</p>}</div>
        </Panel>
      </>}
    </>}
  </AdminConsoleLayout>;
}
