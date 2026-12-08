// Fixture-only staff workflow: never creates real customers or orders.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const base = process.env.STOREFRONT_URL || 'http://127.0.0.1:5183';
try {
  for (const role of ['ADMIN', 'SUPER_ADMIN']) {
    const prefix = role === 'ADMIN' ? '/admin' : '/superadmin';
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.addInitScript(token => {
      localStorage.setItem('rememberMe', 'true'); localStorage.setItem('accessToken', token);
    }, `test.${Buffer.from(JSON.stringify({ sub: '1', roles: [role], exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.test`);
    const customers = [{ id: 1, firstName: 'Website', customerType: 'ONLINE', active: true }];
    let createdOrder, failCustomer = true;
    const creates = [], queries = [], errors = [];
    await context.route('**/api/**', async route => {
      const req = route.request(), url = new URL(req.url()), path = url.pathname.replace(/^\/api/, '');
      let data = [];
      if (path === '/innovation/links') data = {};
      else if (path === '/backoffice/states') data = { '33': 'Tamil Nadu' };
      else if (path === '/backoffice/customers' && req.method() === 'POST') {
        if (failCustomer) return route.fulfill({ status: 400, json: { message: 'Please verify this customer' } });
        data = { ...req.postDataJSON(), id: 2 }; customers.push(data);
      } else if (path === '/backoffice/customers') data = customers;
      else if (path === '/backoffice/products') data = [{ productId: 7, name: 'Arduino Uno', price: 100, gstPercentage: 0, stockQuantity: 10, minimumCost: 10 }];
      else if (path === '/backoffice/orders/preview') data = { subtotal: 100, discount: 0, taxable: 100, cgst: 0, sgst: 0, utgst: 0, igst: 0, total: 100 };
      else if (path === '/backoffice/orders') {
        creates.push(req.postDataJSON());
        createdOrder = { orderId: 41, orderNumber: 'ORD-00000041', source: 'BACKOFFICE', customerId: 2,
          customerFirstName: 'Local Buyer', customerLastName: null, contactPhone: '9876543210',
          buyerAddress: '12 Market Road', deliveryAddressSnapshot: '12 Market Road', totalAmount: 100, subtotalAmount: 100,
          currency: 'INR', status: 'PLACED', paymentStatus: 'PENDING', createdDt: '2026-12-07T10:00:00', items: [], tracking: [] };
        data = createdOrder;
      } else if (path === '/admin/orders' || path === '/orders/admin') {
        queries.push(url.searchParams.get('source'));
        const online = { orderId: 40, orderNumber: 'ORD-00000040', source: 'ONLINE', customerFirstName: 'Website Buyer', totalAmount: 50, currency: 'INR', status: 'PLACED', paymentStatus: 'PAID' };
        let content = createdOrder ? [createdOrder, online] : [online];
        if (url.searchParams.get('source')) content = content.filter(o => o.source === url.searchParams.get('source'));
        data = { content, page: 0, size: 20, totalElements: content.length, totalPages: 1, first: true, last: true };
      } else if (path === '/orders/41') data = createdOrder;
      else if (path === '/payments/orders/41') data = {};
      return route.fulfill({ json: { data } });
    });
    const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message));
    await page.goto(`${base}${prefix}/orders`);
    await page.getByRole('button', { name: 'Create offline order', exact: true }).click({ timeout: 6000 });
    await page.getByLabel('Add product').selectOption('7');
    await page.getByRole('button', { name: 'Add item', exact: true }).click();
    assert.equal(await page.getByLabel('Customer (required)').locator('option[value="1"]').count(), 0);
    await page.getByRole('button', { name: 'Create customer', exact: true }).click();
    const drawer = page.getByRole('dialog');
    await drawer.getByLabel('First name', { exact: true }).fill('Local');
    await drawer.getByLabel('Last name', { exact: true }).fill('Buyer');
    await drawer.getByLabel('Phone', { exact: true }).fill('9876543210');
    await drawer.getByLabel('State / Union territory').selectOption('33');
    await drawer.getByLabel('Billing address').fill('12 Market Road');
    await drawer.getByRole('button', { name: 'Save & select customer' }).click();
    await drawer.getByRole('alert').waitFor();
    assert.equal(await drawer.getByLabel('First name', { exact: true }).inputValue(), 'Local');
    failCustomer = false;
    await drawer.getByRole('button', { name: 'Save & select customer' }).click();
    await drawer.waitFor({ state: 'hidden' });
    assert.equal(await page.getByLabel('Customer (required)').inputValue(), '2');
    assert.equal(await page.getByLabel('Quantity', { exact: true }).inputValue(), '1');
    await page.getByRole('button', { name: 'Review prices & totals', exact: true }).click();
    await page.getByRole('heading', { name: 'Bill totals' }).waitFor();
    await page.getByRole('button', { name: 'Create order & generate bill', exact: true }).click();
    await page.getByRole('heading', { name: 'Order ORD-00000041' }).waitFor();
    assert.equal(creates.length, 1); assert.equal(creates[0].customerId, 2);
    await page.getByRole('link', { name: 'View order', exact: true }).click();
    await page.getByRole('heading', { name: 'ORD-00000041', exact: true }).waitFor();
    assert.ok(await page.getByText('Offline', { exact: true }).isVisible());
    assert.ok(await page.getByText('12 Market Road', { exact: true }).count() >= 1);
    await page.goto(`${base}${prefix}/orders`);
    await page.getByText('Local Buyer', { exact: true }).waitFor();
    assert.ok(await page.getByText('Online', { exact: true }).isVisible());
    await page.getByLabel('Order source', { exact: true }).selectOption('BACKOFFICE');
    await page.waitForFunction(() => !document.body.textContent.includes('ORD-00000040'));
    assert.ok(queries.includes('BACKOFFICE'));
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: join(tmpdir(), `offline-orders-${role}.png`), fullPage: true });
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('PASS: both staff roles create/select offline customers, preserve sale lines, create shared orders, display source/customer/address and filter sources');
} finally { await browser.close(); }
