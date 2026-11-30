// All API calls use fixtures. No real products, payments, emails or uploads are changed.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge', headless: true });
const base = process.env.STOREFRONT_URL || 'http://127.0.0.1:5175';
const content = { schemaVersion: 1, title: 'Smart Garden', summary: 'A thoughtfully built controller that keeps your plants growing.', coverImageId: 'image-1', heroImageId: 'image-1', heroAlt: 'Garden controller', coverAlt: 'Garden controller', makerName: 'Test Maker', makerBio: 'An engineer turning everyday problems into useful devices.', permissionConfirmed: true, topics: ['IoT'], featuredOrder: 0, sections: [
  { type: 'image-text', heading: 'A little care. Every day.', body: 'Monitor moisture and water your plants when they need it.', imageId: 'image-1', alt: 'Controller detail', placement: 'right', fit: 'contain', focal: 'center', items: [] },
  { type: 'wide-image', imageId: 'image-1', alt: 'Garden in use', fit: 'contain', focal: 'center', body: 'Built for everyday growing.', items: [] },
  { type: 'features', heading: 'Purpose in every detail.', items: [{ title: 'Moisture sensing', body: 'Measure what matters.' }, { title: 'Simple controls', body: 'Make it yours.' }] },
  { type: 'specifications', items: [{ title: 'Power', body: '5 V USB' }] },
  { type: 'video', heading: 'See it in action', videoUrl: 'https://youtu.be/dQw4w9WgXcQ', items: [] },
] };
const product = { productId: 7, name: 'Smart Garden', price: 1499, maxPrice: 1799, stockQuantity: 8, gstPercentage: 18, isActive: true };
const image = { uploadId: 'image-1', filename: 'garden.webp', processingStatus: 'READY', largeUrl: 'https://fixture.test/gadget.svg', thumbnailUrl: 'https://fixture.test/gadget.svg' };
let project = { id: 1, slug: 'smart-garden', version: 0, content: structuredClone(content), product, media: { 'image-1': image }, components: [], status: 'DRAFT', everPublished: false };
const publicProject = { ...project, content: structuredClone(content) };
let additions = [], quotes = [], rejectAdd = false, savedBodies = [], published = false;
const errors = [];
const cart = { totalItems: 2, items: [{ productId: 7, productName: 'Smart Garden', quantity: 1, unitPrice: 1499, price: 1499, subtotal: 1499 }, { productId: 8, productName: 'Spare sensor', quantity: 1, unitPrice: 100, price: 100, subtotal: 100 }] };
async function pageFor(role) {
  const context = await browser.newContext();
  if (role) await context.addInitScript(token => { localStorage.setItem('rememberMe', 'true'); localStorage.setItem('accessToken', token); }, `test.${Buffer.from(JSON.stringify({ sub: '1', roles: [role], exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.test`);
  await context.route('https://fixture.test/**', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="750"><rect x="180" y="150" width="640" height="450" rx="30" fill="#1c5045"/><rect x="220" y="190" width="240" height="170" rx="12" fill="#aaca8c"/><circle cx="650" cy="300" r="70" fill="#dbe5ba"/><g fill="#cda769"><rect x="240" y="470" width="50" height="80"/><rect x="330" y="470" width="50" height="80"/><rect x="420" y="470" width="50" height="80"/></g></svg>' }));
  await context.route('**/api/**', async route => {
    if (!['xhr', 'fetch'].includes(route.request().resourceType())) return route.continue();
    const req = route.request(), path = new URL(req.url()).pathname.replace(/^\/api/, '');
    let data = [];
    if (path === '/innovation/links') data = { 7: 'smart-garden' };
    else if (path === '/innovation') data = { items: [publicProject], page: 0, totalPages: 1, totalElements: 1, topics: ['IoT'] };
    else if (path === '/innovation/smart-garden' || path === '/innovation/product/7') data = publicProject;
    else if (path === '/cart/items') { additions.push(req.postDataJSON()); if (rejectAdd) return route.fulfill({ status: 400, json: { message: 'Insufficient stock for product: 7' } }); data = cart; }
    else if (path === '/cart') data = cart;
    else if (path === '/cart/checkout/quote') { quotes.push(req.postDataJSON()); data = { totalItems: 1, totalAmount: 1499, subtotalAmount: 1499 }; }
    else if (path.includes('gateways')) data = [{ gateway: 'RAZORPAY', feePercentage: 0 }];
    else if (path === '/products') data = { content: [product], totalElements: 1, totalPages: 1 };
    else if (path === '/products/7/details') data = product;
    else if (path === '/admin/innovation/1/media') data = [image];
    else if (path === '/admin/innovation/1/preview') data = project;
    else if (path === '/admin/innovation/1/publish') { published = true; project.status = 'PUBLISHED'; project.everPublished = true; project.version++; data = project; }
    else if (path === '/admin/innovation/1/unpublish') { project.status = 'DRAFT'; project.version++; data = project; }
    else if (path === '/admin/innovation/1') { if (req.method() === 'PUT') { const body = req.postDataJSON(); savedBodies.push(body); project = { ...project, ...body, version: project.version + 1 }; } data = project; }
    else if (path === '/admin/innovation') {
      if (req.method() === 'POST') { const body = req.postDataJSON(); project = { ...project, ...body, id: 1, version: 0, status: 'DRAFT', everPublished: false }; data = project; }
      else data = [project];
    }
    return route.fulfill({ json: { data } });
  });
  const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); return page;
}
try {
  const guest = await pageFor();
  await guest.goto(`${base}/innovation`); await guest.getByRole('heading', { name: 'Smart Garden' }).waitFor();
  await guest.screenshot({ path: join(tmpdir(), 'innovation-gallery-desktop.png'), fullPage: true });
  await guest.goto(`${base}/innovation/smart-garden`); await guest.getByRole('heading', { name: 'Smart Garden', exact: true }).waitFor();
  await guest.screenshot({ path: join(tmpdir(), 'innovation-showcase-desktop.png'), fullPage: true });
  await guest.getByRole('button', { name: 'Buy Now', exact: true }).first().click(); await guest.waitForURL('**/login?returnTo=*');
  assert.match(new URL(guest.url()).searchParams.get('returnTo'), /^\/innovation\/smart-garden\?quantity=1$/);
  const user = await pageFor('USER'); await user.setViewportSize({ width: 390, height: 844 });
  await user.goto(`${base}/innovation/smart-garden`); await user.getByRole('heading', { name: 'Smart Garden', exact: true }).waitFor();
  assert.ok(await user.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const mobileNav = await user.locator('.store-mobile-nav').boundingBox(), purchase = await user.locator('.innovation-mobile-purchase').boundingBox();
  assert.ok(purchase.y + purchase.height <= mobileNav.y + 2, 'Purchase bar must not cover mobile navigation');
  await user.screenshot({ path: join(tmpdir(), 'innovation-showcase-mobile.png'), fullPage: true });
  rejectAdd = true; await user.locator('.innovation-mobile-purchase button').click(); await user.getByRole('alert').waitFor(); assert.ok(user.url().endsWith('/innovation/smart-garden'));
  rejectAdd = false; await user.locator('.innovation-mobile-purchase button').click(); await user.waitForURL('**/client/cart?buyNow=7');
  await user.getByLabel('Select Smart Garden').waitFor(); assert.equal(await user.getByLabel('Select Smart Garden').isChecked(), true); assert.equal(await user.getByLabel('Select Spare sensor').isChecked(), false);
  await user.waitForTimeout(500); assert.ok(quotes.every(q => q.productIds.length === 1 && q.productIds[0] === 7)); assert.deepEqual(additions.at(-1), { productId: 7, quantity: 1 });
  const admin = await pageFor('SUPER_ADMIN'); await admin.goto(`${base}/superadmin/innovation/1/edit`);
  await admin.getByLabel('Project title', { exact: true }).waitFor(); await admin.getByLabel('Project title', { exact: true }).fill('Garden controller revised');
  await admin.getByRole('button', { name: 'Save draft', exact: true }).click(); await admin.getByRole('status').filter({ hasText: 'Draft saved' }).waitFor(); assert.equal(savedBodies.at(-1).content.title, 'Garden controller revised'); assert.equal(publicProject.content.title, 'Smart Garden');
  await admin.getByLabel('Section type', { exact: true }).selectOption('text'); await admin.getByRole('button', { name: '+ Add section', exact: true }).click();
  assert.equal(await admin.locator('.innovation-section-editor').count(), 6);
  await admin.getByRole('button', { name: 'Move section 6 up', exact: true }).click();
  await admin.getByRole('button', { name: 'Save & preview', exact: true }).click(); await admin.getByTitle('Innovation draft preview').waitFor();
  const frame = admin.frameLocator('iframe[title="Innovation draft preview"]'); await frame.getByRole('heading', { name: 'Garden controller revised', exact: true }).waitFor(); assert.equal(await frame.getByRole('button', { name: 'Buy Now', exact: true }).first().isDisabled(), true);
  await admin.getByLabel('Project title', { exact: true }).fill('Garden controller newest');
  await admin.getByRole('button', { name: 'Save & preview', exact: true }).click();
  await frame.getByRole('heading', { name: 'Garden controller newest', exact: true }).waitFor();
  await admin.getByRole('button', { name: 'Close preview', exact: true }).click();
  await admin.getByRole('button', { name: 'Publish showcase', exact: true }).click(); await admin.getByRole('status').filter({ hasText: 'Showcase published' }).waitFor(); assert.equal(published, true);
  await admin.setViewportSize({ width: 390, height: 844 }); assert.ok(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await admin.screenshot({ path: join(tmpdir(), 'innovation-editor-mobile.png'), fullPage: true });
  await admin.goto(`${base}/superadmin/innovation/new?productId=7`);
  await admin.getByLabel('Project title', { exact: true }).waitFor();
  assert.equal(await admin.getByRole('button', { name: 'Publish showcase', exact: true }).isDisabled(), true);
  await admin.getByLabel('Project title', { exact: true }).fill('A new creation');
  await admin.getByPlaceholder('smart-garden-controller').fill('a-new-creation');
  await admin.getByRole('button', { name: 'Save draft', exact: true }).click();
  await admin.waitForURL('**/superadmin/innovation/1/edit');
  await admin.getByRole('button', { name: 'Refresh media', exact: true }).waitFor();
  assert.equal(await admin.getByLabel('Project title', { exact: true }).inputValue(), 'A new creation');
  assert.deepEqual(errors, []); console.log('Innovation browser checks passed: gallery, desktop/mobile layout, guest return, stock failure, Buy Now selection, draft save, section ordering, preview and publish.');
} finally { await browser.close(); }
