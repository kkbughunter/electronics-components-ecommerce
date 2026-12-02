export const todayInIndia = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
export const financeMoney = value => value == null ? 'Cost needed' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(Number(value));

export function entryPayload(form) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) || !form.category) throw new Error('Choose a date and category.');
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(form.amount) || Number(form.amount) <= 0) throw new Error('Enter a positive amount with at most two decimal places.');
  if (!form.reference.trim() || !form.description.trim()) throw new Error('Add a reference and description.');
  if (form.orderId && (!/^\d+$/.test(form.orderId) || !Number.isSafeInteger(Number(form.orderId)) || Number(form.orderId) < 1)) throw new Error('Enter a valid order ID.');
  return { date: form.date, category: form.category, amount: form.amount, reference: form.reference.trim(), description: form.description.trim(), orderId: form.orderId ? Number(form.orderId) : null };
}
export function openingPayload(expectedQuantity, rows, reason) {
  if (!reason.trim()) throw new Error('Add a reconciliation reason.');
  const batches = rows.map(row => {
    if (!/^\d+$/.test(row.quantity) || !Number.isSafeInteger(Number(row.quantity)) || Number(row.quantity) < 1 || !/^\d{1,12}(\.\d{1,4})?$/.test(row.unitCost) || !row.reference.trim()) throw new Error('Each batch needs a positive whole quantity, purchase cost (up to 4 decimals), and supplier or bill reference.');
    return { quantity: Number(row.quantity), unitCost: row.unitCost, reference: row.reference.trim() };
  });
  if (!batches.length || batches.reduce((sum, row) => sum + row.quantity, 0) !== expectedQuantity) throw new Error('Batch quantities must match current stock.');
  return { expectedQuantity, batches, reason: reason.trim() };
}
