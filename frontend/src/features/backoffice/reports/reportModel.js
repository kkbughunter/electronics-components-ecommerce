export const money = value => value == null ? 'Unknown' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value));
export const price = value => value == null ? 'Unknown' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 4 }).format(Number(value));
export const count = value => new Intl.NumberFormat('en-IN').format(value);
export const date = value => value ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value)) : 'Not recorded';
export function totals(rows, fields) {
  return Object.fromEntries(fields.map(field => [field, rows.some(row => row[field] == null) ? null : rows.reduce((sum, row) => sum + Number(row[field]), 0)]));
}
export function saleBreakdown(sales) {
  const prices = new Map();
  for (const sale of sales) if (sale.recognition === 'PAID') prices.set(Number(sale.unitPrice), (prices.get(Number(sale.unitPrice)) || 0) + sale.quantity);
  return [...prices].map(([unitPrice, quantity]) => `${count(quantity)} × ${price(unitPrice)}`).join(' + ') || '—';
}
export const filterBatches = (rows, search, category) => rows.filter(row => (!category || row.category === category) && `${row.item} ${row.vendorName} ${row.purchaseOrderId || ''}`.toLowerCase().includes(search.trim().toLowerCase()));
export function groupBatches(rows) {
  const groups = new Map();
  for (const row of rows) { if (!groups.has(row.category)) groups.set(row.category, []); groups.get(row.category).push(row); }
  return [...groups];
}
export const batchFields = ['receivedQuantity', 'purchaseTotal', 'soldQuantity', 'revenue', 'cost', 'profit', 'stockQuantity', 'stockValue'];
export const sourceLabel = source => ({ PURCHASE_RECEIPT: 'Received purchase', UNALLOCATED: 'Missing sale allocation', UNRECORDED_STOCK: 'Stock without receipt history', LEGACY_OPENING: 'Opening stock (estimated)', OPENING_STOCK: 'Opening stock', OPENING_RECONCILIATION: 'Opening stock', LEGACY_RETURN: 'Legacy return', CATALOG_ADJUSTMENT: 'Stock adjustment' }[source] || source);
