// Read-only fixture workflow. No live purchase or sale data is created.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const base = process.env.STOREFRONT_URL || 'http://127.0.0.1:5183';
const first = { key: 'lot-1', lotId: 1, productId: 1, item: 'ESP32', category: 'MCUs', purchaseOrderId: 10, vendorName: 'VR', receivedAt: '2026-10-13T12:00:00', source: 'PURCHASE_RECEIPT', originalQuantity: 5, receivedQuantity: 5, purchasePrice: 325, purchaseTotal: 1625, soldQuantity: 5, revenue: 1905, cost: 1625, profit: 280, stockQuantity: 0, stockValue: 0, estimated: false };
const second = { ...first, key: 'lot-2', lotId: 2, purchaseOrderId: 11, vendorName: 'AHS', receivedAt: '2026-10-30T12:00:00', originalQuantity: 25, receivedQuantity: 25, purchasePrice: 310, purchaseTotal: 7750, soldQuantity: 1, revenue: 365, cost: 310, profit: 55, stockQuantity: 24, stockValue: 7440 };
const split = (batch, orderId, quantity, unitPrice, cost, profit) => ({ orderId, orderNumber: `ORD-${orderId}`, productId: 1, productName: 'ESP32', batchKey: batch.key, purchaseOrderId: batch.purchaseOrderId, vendorName: batch.vendorName, receivedAt: batch.receivedAt, date: '2026-11-01T12:00:00', recognition: 'PAID', quantity, unitPrice, unitCost: batch.purchasePrice, revenue: quantity * unitPrice, cost, profit, estimated: false });
first.sales = [split(first, 2, 4, 385, 1300, 240), split(first, 4, 1, 365, 325, 40)];
second.sales = [split(second, 4, 1, 365, 310, 55)];
const order = (id, splits) => ({ orderId: id, orderNumber: `ORD-${id}`, date: '2026-11-01T12:00:00', buyer: 'Local buyer', source: 'BACKOFFICE', status: 'DELIVERED', paymentStatus: 'PAID', recognition: 'PAID', revenue: splits.reduce((s, r) => s + r.revenue, 0), cost: splits.reduce((s, r) => s + r.cost, 0), profit: splits.reduce((s, r) => s + r.profit, 0), estimated: false, splits });
const fixture = { batches: [first, second], orders: [order(4, [first.sales[1], second.sales[0]]), order(2, [first.sales[0]])] };
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(token => {
    localStorage.setItem('rememberMe', 'true'); localStorage.setItem('accessToken', token);
  }, `test.${Buffer.from(JSON.stringify({ sub: '1', roles: ['SUPER_ADMIN'], exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.test`);
  let mode = 'normal'; const errors = [];
  await context.route('**/api/**', route => {
    if (!new URL(route.request().url()).pathname.startsWith('/api/')) return route.continue();
    if (route.request().url().includes('/admin/finance/overall')) {
      if (mode === 'error') return route.fulfill({ status: 500, json: { message: 'Report temporarily unavailable' } });
      return route.fulfill({ json: { data: mode === 'empty' ? { batches: [], orders: [] } : mode === 'mismatch' ? { ...fixture, warnings: ['ESP32: batch stock is 24 but catalog stock is 25. Stock valuation is unknown until reconciled.'], batches: [{ ...first, stockValue: null }, { ...second, stockValue: null }] } : fixture } });
    }
    return route.fulfill({ json: { data: [] } });
  });
  const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${base}/superadmin/overall-report`);
  await page.getByText('4 × ₹385 + 1 × ₹365', { exact: true }).waitFor().catch(async error => { console.log(page.url(), await page.locator('body').innerText(), errors); throw error; });
  assert.equal(await page.getByText('₹335.00', { exact: true }).count(), 3);
  const firstRow = page.locator('tbody tr').filter({ hasText: 'Batch #1' });
  await firstRow.locator('summary').click();
  assert.equal(await firstRow.getByRole('link', { name: 'ORD-4' }).count(), 1);
  await page.screenshot({ path: join(tmpdir(), 'overall-report-desktop.png'), fullPage: true });
  await firstRow.getByRole('link', { name: 'ORD-4' }).click();
  await page.getByText('Showing order #4').waitFor();
  assert.equal(await page.getByRole('cell', { name: '₹325', exact: true }).count(), 1);
  assert.equal(await page.getByRole('cell', { name: '₹310', exact: true }).count(), 1);
  assert.equal(await page.getByRole('cell', { name: '₹95.00', exact: true }).count(), 1);
  await page.screenshot({ path: join(tmpdir(), 'order-profit-desktop.png'), fullPage: true });
  await page.getByRole('button', { name: 'Show all orders' }).click();
  await page.getByLabel('Search order, customer or item').fill('ORD-2');
  assert.equal(await page.locator('details').count(), 1);
  await page.goto(`${base}/superadmin/overall-report`);
  await page.getByLabel('Search item, vendor or purchase order').fill('AHS');
  assert.equal(await page.getByText('Batch #1', { exact: false }).count(), 0);
  await page.getByLabel('Search item, vendor or purchase order').fill('missing');
  await page.getByText('No matching inventory or sales records.').waitFor();
  await page.getByLabel('Search item, vendor or purchase order').fill('');
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.screenshot({ path: join(tmpdir(), 'overall-report-mobile.png'), fullPage: true });
  mode = 'error'; await page.getByRole('button', { name: 'Refresh report' }).click();
  await page.getByRole('alert').waitFor();
  mode = 'normal'; await page.getByRole('button', { name: 'Retry report' }).click();
  await page.getByText('4 × ₹385 + 1 × ₹365', { exact: true }).waitFor();
  mode = 'mismatch'; await page.getByRole('button', { name: 'Refresh report' }).click();
  await page.getByText('Stock reconciliation needed').waitFor();
  assert.equal(await page.getByText('Unknown', { exact: true }).count(), 5);
  mode = 'empty'; await page.reload(); await page.getByText('No matching inventory or sales records.').waitFor();
  await page.goto(`${base}/superadmin/order-profit`); await page.getByText('No matching orders.').waitFor();
  assert.deepEqual(errors, []);
  console.log('Overall report browser checks passed: batch splits, order profits, navigation, filtering, mobile, retry and empty states.');
} finally { await browser.close(); }
