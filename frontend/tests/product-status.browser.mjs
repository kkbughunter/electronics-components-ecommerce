// Super admin can activate / deactivate products from the product list and the product edit page. All requests are mocked.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const base = process.env.STOREFRONT_URL || 'http://127.0.0.1:5173';
const products = [
  { productId: 1, name: 'ESP32 Dev Board', price: 349, maxPrice: 449, stockQuantity: 24, categoryName: 'Boards', isActive: true },
  { productId: 2, name: 'Old Relay Module', price: 99, maxPrice: 120, stockQuantity: 0, categoryName: 'Relays', isActive: false },
];
const calls = [];
let failActivate = false;
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge', headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const payload = Buffer.from(JSON.stringify({ sub: '1', type: 'access', roles: ['SUPER_ADMIN'], exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
  await context.addInitScript(t => { localStorage.setItem('accessToken', t); localStorage.setItem('rememberMe', 'true'); }, `test.${payload}.test`);
  await context.route('**/api/**', route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (!path.startsWith('/api/')) return route.continue();
    const status = path.match(/^\/api\/products\/(\d+)\/(activate|deactivate)$/);
    if (status && req.method() === 'PATCH') {
      calls.push(`${status[2]} ${status[1]}`);
      if (status[2] === 'activate' && failActivate) return route.fulfill({ status: 400, json: { message: 'Main image is required before activation' } });
      const product = products.find(p => p.productId === Number(status[1]));
      product.isActive = status[2] === 'activate';
      return route.fulfill({ json: { data: product } });
    }
    if (path === '/api/products') return route.fulfill({ json: { data: { content: products, page: 0, size: 20, totalPages: 1, totalElements: products.length, first: true, last: true } } });
    const details = path.match(/^\/api\/products\/(\d+)\/details$/);
    if (details) return route.fulfill({ json: { data: { ...products.find(p => p.productId === Number(details[1])), description: 'Board', gstPercentage: 18, images: [] } } });
    if (path.includes('profit-policy')) return route.fulfill({ json: { data: { purchaseCost: 200, sellingPrice: 349, feePercentage: 2, costPolicy: 'LATEST' } } });
    return route.fulfill({ json: { data: [] } });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  await page.goto(`${base}/superadmin/products`);
  const deactivate = page.getByRole('button', { name: 'Deactivate ESP32 Dev Board' });
  await deactivate.waitFor();
  // Cancelling the confirmation changes nothing.
  page.once('dialog', d => d.dismiss());
  await deactivate.click();
  assert.deepEqual(calls, []);
  assert.equal(page.url(), `${base}/superadmin/products`, 'button click does not open the row');
  page.once('dialog', d => { assert.match(d.message(), /hidden from the store/); d.accept(); });
  await deactivate.click();
  await page.getByText('"ESP32 Dev Board" is now inactive and hidden from the store.').waitFor();
  await page.getByRole('button', { name: 'Activate ESP32 Dev Board' }).waitFor();
  assert.deepEqual(calls, ['deactivate 1']);

  failActivate = true;
  await page.getByRole('button', { name: 'Activate Old Relay Module' }).click();
  await page.getByRole('alert').filter({ hasText: 'Main image is required before activation' }).waitFor();
  failActivate = false;
  await page.getByRole('button', { name: 'Activate Old Relay Module' }).click();
  await page.getByText('"Old Relay Module" is active again.').waitFor();
  await page.screenshot({ path: join(tmpdir(), 'product-status-list.png') });

  await page.goto(`${base}/superadmin/products/2/edit`);
  const editDeactivate = page.getByRole('button', { name: 'Deactivate product' });
  await editDeactivate.waitFor();
  assert.equal(await editDeactivate.isDisabled(), true, 'status is locked while the edit form is open');
  await page.getByText('Save or cancel your edits to change the product status.').waitFor();
  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  page.once('dialog', d => d.accept());
  await editDeactivate.click();
  await page.getByText('Product deactivated. It is hidden from the store.').waitFor();
  await page.getByRole('button', { name: 'Activate product' }).waitFor();
  await page.screenshot({ path: join(tmpdir(), 'product-status-edit.png'), fullPage: false });
  assert.deepEqual(calls, ['deactivate 1', 'activate 2', 'activate 2', 'deactivate 2']);
  assert.deepEqual(errors, []);
  console.log('Product status checks passed: list deactivate/activate with confirmation and errors, edit-page deactivate.');
} finally { await browser.close(); }
