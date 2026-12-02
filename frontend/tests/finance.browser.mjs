// Browser QA uses API fixtures only; no real financial records are touched.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const base = process.env.STOREFRONT_URL || 'http://127.0.0.1:5175';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const categories = [
  { value: 'SHIPPING', label: 'Customer delivery expense', profitEffect: -1, cashDirection: -1 },
  { value: 'PURCHASE_PAYMENT', label: 'Supplier payment (cash only)', profitEffect: 0, cashDirection: -1 },
  { value: 'OTHER_INCOME', label: 'Other income', profitEffect: 1, cashDirection: 1 },
];
const report = {
  from: today, to: today, salesRevenue: 529, salesTax: 0, shippingCollected: 50, customerFeeRecovery: 0,
  inventoryCost: 450, grossProfit: 79, otherIncome: 0, operatingExpenses: 65, gatewayCharges: 0, stockAdjustmentLoss: 0, netProfit: 14,
  paidOrders: 1, unpaidOrders: 0, unpaidOrderValue: 0, missingCostLines: 0, estimatedCostLines: 0, gatewayFeesToVerify: 0,
  journalCashIn: 0, journalCashOut: 65, stockValue: 5900, knownStockValue: 5900, stockProductsMissingCost: 0, estimatedStockProducts: 0,
  sales: [{ orderId: 1, orderNumber: 'ORD-00000001', date: today, status: 'PLACED', paymentStatus: 'PAID', revenue: 529, cost: 450, gatewayCharges: 0, grossProfit: 79, estimatedCost: false, missingCostLines: 0 }],
  entries: [], categories,
  stock: [{ productId: 7, name: 'ESP32-C3 Super Mini', quantity: 31, value: 6350, estimated: true, canSetOpeningBatches: true, batches: [] }],
};
const created = [], openings = [], queries = [], errors = [];
let failSave = false;
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(token => { localStorage.setItem('rememberMe', 'true'); localStorage.setItem('accessToken', token); }, `test.${Buffer.from(JSON.stringify({ sub: '1', roles: ['SUPER_ADMIN'], exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.test`);
  await context.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname.replace(/^\/api/, ''); let data = [];
    if (path === '/admin/finance') { queries.push(url.search); data = report; }
    else if (path === '/admin/finance/entries') {
      created.push(req.postDataJSON());
      if (failSave) return route.fulfill({ status: 400, json: { message: 'Fixture expense was rejected' } });
      const body = req.postDataJSON(); data = { ...body, id: 1, entryDate: body.date }; report.entries = [data];
    } else if (path === '/admin/finance/entries/1/void') {
      data = report.entries[0]; data.voidedAt = new Date().toISOString(); data.voidReason = req.postDataJSON().reason;
    } else if (path === '/admin/finance/opening-batches/7') {
      openings.push(req.postDataJSON()); data = openings.at(-1).batches; report.stock[0].estimated = false;
    }
    return route.fulfill({ json: { data } });
  });
  const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${base}/superadmin/finance`);
  await page.getByRole('heading', { name: 'Profit calculation' }).waitFor();
  assert.equal(await page.getByText('₹14.00', { exact: true }).count(), 2);
  await page.screenshot({ path: join(tmpdir(), 'finance-overview-desktop.png'), fullPage: true });
  await page.getByRole('button', { name: 'Income & expenses', exact: true }).click();
  await page.getByLabel('Category', { exact: true }).selectOption('PURCHASE_PAYMENT');
  await page.getByText('Cash only — excluded from profit.').waitFor();
  await page.getByLabel('Category', { exact: true }).selectOption('SHIPPING');
  await page.getByLabel('Amount (₹)', { exact: true }).fill('65.50');
  await page.getByLabel('Bill / transaction reference').fill('Courier-123');
  await page.getByLabel('Description', { exact: true }).fill('Delivery to customer');
  failSave = true;
  await page.getByRole('button', { name: 'Save entry', exact: true }).click(); await page.getByRole('alert').waitFor();
  assert.equal(await page.getByLabel('Amount (₹)', { exact: true }).inputValue(), '65.50');
  failSave = false;
  await page.getByRole('button', { name: 'Save entry', exact: true }).click(); await page.getByRole('button', { name: 'Void #1', exact: true }).waitFor();
  assert.equal(created[0].requestKey, created[1].requestKey, 'Retry must use the same idempotency key');
  await page.getByRole('button', { name: 'Void #1', exact: true }).click();
  await page.getByLabel('Void reason').fill('Duplicate bill');
  await page.getByRole('button', { name: 'Confirm void', exact: true }).click(); await page.getByText('Voided: Duplicate bill').waitFor();
  await page.getByRole('button', { name: 'Stock batches', exact: true }).click();
  await page.getByRole('button', { name: 'Set opening batches', exact: true }).click();
  await page.getByLabel('Batch 1 quantity', { exact: true }).fill('6');
  await page.getByLabel('Batch 1 cost per piece (₹)', { exact: true }).fill('225');
  await page.getByLabel('Batch 1 supplier / bill', { exact: true }).fill('Supplier A');
  await page.getByRole('button', { name: 'Add batch', exact: true }).click();
  await page.getByLabel('Batch 2 quantity', { exact: true }).fill('25');
  await page.getByLabel('Batch 2 cost per piece (₹)', { exact: true }).fill('200');
  await page.getByLabel('Batch 2 supplier / bill', { exact: true }).fill('Supplier B');
  await page.getByLabel('Reconciliation reason').fill('Original bills checked');
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile page should not overflow');
  await page.screenshot({ path: join(tmpdir(), 'finance-opening-mobile.png'), fullPage: true });
  await page.getByRole('button', { name: 'Save opening batches', exact: true }).click();
  await page.getByRole('heading', { name: 'Current stock by purchase batch' }).waitFor();
  assert.deepEqual(openings[0].batches.map(b => [b.quantity, b.unitCost]), [[6, '225'], [25, '200']]);
  report.missingCostLines = 1; report.netProfit = null;
  await page.getByRole('button', { name: 'Profit & loss', exact: true }).click(); await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await page.getByText('1 cost or stock-return records are missing. Net profit is withheld.').waitFor();
  assert.ok(await page.getByText('Cost needed', { exact: true }).count() >= 1);
  await page.screenshot({ path: join(tmpdir(), 'finance-overview-mobile.png'), fullPage: true });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []); assert.ok(queries.length >= 4);
  console.log('Finance browser QA passed: report, cash-only category, failed-save retry, journal void, opening batches, missing-cost warning, desktop/mobile layout.');
} finally { await browser.close(); }
