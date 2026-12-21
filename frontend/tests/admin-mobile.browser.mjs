// Admin + super-admin responsive checks with mocked APIs (no real data is changed).
// Every console page at phone width must fit without sideways overflow; the phone menu drawer and tab bar must navigate.
// Usage: STOREFRONT_URL=http://127.0.0.1:5173 node tests/admin-mobile.browser.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const out = join(tmpdir(), 'villpo-admin-mobile');
const width = 390;
await mkdir(out, { recursive: true });
const base = process.env.STOREFRONT_URL || 'http://127.0.0.1:5173';
const paginate = content => ({ content, page: 0, size: 20, first: true, last: true, totalPages: 1, totalElements: content.length });
const product = { productId: 1, name: 'ESP32 Development Board WiFi + Bluetooth Dual Core Module', price: 349, maxPrice: 449, stockQuantity: 24, categoryId: 1, categoryName: 'Development boards', isActive: true, gstPercentage: 18 };
const order = { orderId: 1, orderNumber: 'VIL-2026-000123', status: 'PLACED', paymentStatus: 'PAID', customerFirstName: 'Long', customerLastName: 'Customername', customerEmail: 'long.customer.address@example.test', totalAmount: 1349.5, createdDt: new Date().toISOString(), items: [{ productId: 1, productName: product.name, quantity: 2, unitPrice: 349, lineTotal: 698 }], shippingAddress: {}, billingAddress: {} };
const customer = { customerId: 1, firstName: 'Test', lastName: 'Maker', email: 'long.customer.address@example.test', phone: '9876543210', isActive: true, billingAddress: {}, shippingAddress: {} };

const pages = [
  ['SUPER_ADMIN', '/superadmin'], ['SUPER_ADMIN', '/superadmin/orders'], ['SUPER_ADMIN', '/superadmin/orders/1'], ['SUPER_ADMIN', '/superadmin/products'],
  ['SUPER_ADMIN', '/superadmin/categories'], ['SUPER_ADMIN', '/superadmin/customers'], ['SUPER_ADMIN', '/superadmin/sales/new'], ['SUPER_ADMIN', '/superadmin/company'],
  ['SUPER_ADMIN', '/superadmin/finance'], ['SUPER_ADMIN', '/superadmin/overall-report'], ['SUPER_ADMIN', '/superadmin/order-profit'], ['SUPER_ADMIN', '/superadmin/vendors'],
  ['SUPER_ADMIN', '/superadmin/vendor-items'], ['SUPER_ADMIN', '/superadmin/purchases'], ['SUPER_ADMIN', '/superadmin/purchases/new'], ['SUPER_ADMIN', '/superadmin/price-changes'],
  ['SUPER_ADMIN', '/superadmin/sliders'], ['SUPER_ADMIN', '/superadmin/main-banners'], ['SUPER_ADMIN', '/superadmin/site-theme'], ['SUPER_ADMIN', '/superadmin/payment-gateways'], ['SUPER_ADMIN', '/superadmin/coupons'],
  ['SUPER_ADMIN', '/superadmin/elite-shopper'], ['SUPER_ADMIN', '/superadmin/innovation'], ['SUPER_ADMIN', '/superadmin/our-products'], ['SUPER_ADMIN', '/superadmin/reports'],
  ['ADMIN', '/admin/orders'], ['ADMIN', '/admin/customers'], ['ADMIN', '/admin/sales/new'],
];

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const results = [];
for (const role of ['SUPER_ADMIN', 'ADMIN']) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', hasTouch: width < 800, isMobile: width < 800 });
  const payload = Buffer.from(JSON.stringify({ sub: '1', type: 'access', roles: [role], exp: Math.floor(Date.now() / 1000) + 3600, email: 'superadmin.long.address@example.test' })).toString('base64url');
  await context.addInitScript(t => { localStorage.setItem('accessToken', t); localStorage.setItem('rememberMe', 'true'); }, `test.${payload}.test`);
  await context.route('**/api/**', route => {
    const full = new URL(route.request().url()).pathname;
    if (!full.startsWith('/api/')) return route.continue();
    const p = full.replace(/^\/api/, '');
    let data = /\/(details|status|summary|settings|company|policy|dashboard|overall|report)/.test(p) ? {} : [];
    if (/purchase-orders|price-changes/.test(p)) data = paginate([]);
    else if (p === '/admin/finance') data = { salesRevenue: 125000, inventoryCost: 80000, grossProfit: 45000, otherIncome: 0, operatingExpenses: 12000, gatewayCharges: 1500, stockAdjustmentLoss: 0, netProfit: 31500, paidOrders: 42, stockValue: 230000, unpaidOrders: 2, unpaidOrderValue: 1800, sales: [], stock: [], entries: [], journal: [] };
    else if (p === '/categories') data = [{ categoryId: 1, categoryName: 'Development boards', productCount: 3 }];
    else if (p === '/products' || p === '/products/active') data = paginate([product]);
    else if (p.match(/^\/(admin\/)?orders(\/admin)?$/)) data = paginate([order]);
    else if (p.match(/^\/(admin\/)?orders\/1$/)) data = order;
    else if (p === '/customers' || p === '/admin/customers') data = [customer];
    else if (p.endsWith('/tracking')) data = [];
    else if (p === '/admin/delivery-charges') data = { defaultCharge: 85, maxOrderWeightKg: 3, stateCharges: [{ stateCode: '33', stateName: 'Tamil Nadu', amount: 65 }, { stateCode: '29', stateName: 'Karnataka', amount: 75 }] };
    return route.fulfill({ json: { data } });
  });
  for (const [r, path] of pages.filter(([x]) => x === role)) {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 120)));
    await page.goto(base + path);
    await page.waitForTimeout(900);
    const m = await page.evaluate(vw => {
      const content = document.querySelector('.admin-content');
      const wide = [];
      if (content) for (const el of content.querySelectorAll('*')) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0) continue;
        if (rect.right > vw + 2 && !el.closest('.overflow-x-auto, .overflow-auto, [class*=overflow-x], table')) wide.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 50)} r=${Math.round(rect.right)}`);
      }
      return { hasLayout: Boolean(content), contentOverflow: content ? content.scrollWidth - content.clientWidth : null, doc: document.documentElement.scrollWidth - vw, wide: wide.slice(0, 5), text: document.body.innerText.slice(0, 80).replace(/\n/g, ' | ') };
    }, width);
    results.push({ path, ...m, errors });
    await page.screenshot({ path: join(out, `${path.replace(/\//g, '_') || 'root'}.png`) });
    await page.close();
  }
  await context.close();
}

for (const r of results) {
  assert.ok(r.hasLayout, `${r.path} did not render the console: ${r.text}`);
  assert.equal(r.contentOverflow, 0, `${r.path} overflows sideways: ${r.wide.join('; ')}`);
  assert.equal(r.doc, 0, `${r.path} page overflows sideways`);
  assert.deepEqual(r.errors, [], `${r.path} page errors`);
}

// Drawer + tab bar on a phone, sidebar on desktop.
const payload = Buffer.from(JSON.stringify({ sub: '1', type: 'access', roles: ['SUPER_ADMIN'], exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', hasTouch: true, isMobile: true });
await context.addInitScript(t => { localStorage.setItem('accessToken', t); localStorage.setItem('rememberMe', 'true'); }, `test.${payload}.test`);
await context.route('**/api/**', route => new URL(route.request().url()).pathname.startsWith('/api/') ? route.fulfill({ json: { data: paginate([]) } }) : route.continue());
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(base + '/superadmin/purchases');
await page.locator('.admin-tabbar').waitFor({ timeout: 8000 }).catch(async e => { console.log(await page.locator('body').innerText(), errors); throw e; });
const drawer = page.locator('#admin-navigation');
assert.equal(await drawer.isVisible(), false, 'menu drawer starts closed on phones');
assert.equal(await page.locator('.admin-tabbar button').count(), 5);
await page.getByRole('button', { name: 'Open menu' }).click();
await page.getByRole('button', { name: 'Close menu' }).waitFor();
assert.equal(await page.locator('#admin-navigation [aria-current="page"]').getAttribute('aria-label'), 'Purchase order', 'current page group is expanded in the menu');
assert.equal(await page.evaluate(() => document.querySelector('#admin-navigation').contains(document.activeElement)), true, 'focus moves into the drawer');
await page.screenshot({ path: join(out, 'drawer-open.png') });
await page.keyboard.press('Escape');
await page.waitForFunction(() => getComputedStyle(document.querySelector('#admin-navigation')).visibility === 'hidden');
await page.getByRole('button', { name: 'Open menu' }).click();
await page.locator('#admin-navigation').getByRole('button', { name: 'Coupons' }).click();
await page.waitForURL('**/superadmin/coupons');
assert.equal(await page.locator('#admin-navigation').isVisible(), false, 'drawer closes after navigating');
await page.locator('.admin-tabbar').getByRole('button', { name: 'Orders' }).click();
await page.waitForURL('**/superadmin/orders');
assert.equal(await page.locator('.admin-tabbar [aria-current="page"]').innerText(), 'Orders');
await page.locator('.admin-tabbar').getByRole('button', { name: 'Menu' }).click();
await page.getByRole('button', { name: 'Close menu' }).click();
for (const w of [360, 768]) {
  await page.setViewportSize({ width: w, height: 900 });
  assert.equal(await page.evaluate(() => document.querySelector('.admin-content').scrollWidth <= document.querySelector('.admin-content').clientWidth), true, `orders fits at ${w}`);
}
await page.screenshot({ path: join(out, 'tablet-orders.png') });
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForFunction(() => getComputedStyle(document.querySelector('#admin-navigation')).visibility === 'visible');
assert.equal(await page.locator('.admin-tabbar').isVisible(), false, 'no tab bar on desktop');
assert.equal(await page.locator('.admin-topbar').isVisible(), false, 'no phone top bar on desktop');
await page.screenshot({ path: join(out, 'desktop-orders.png') });
assert.deepEqual(errors, []);
await browser.close();
console.log(`Admin mobile checks passed for ${results.length} pages. Screenshots in ${out}`);
