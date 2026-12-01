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
let uploadFails = true, deactivateFails = true, creations = 0;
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
    else if (path === '/innovation') data = { items: project.status === 'PUBLISHED' ? Array.from({length: 8}, (_, i) => ({ ...publicProject, id: i + 1, slug: `garden-${i}` })) : [], page: 0, totalPages: 1, totalElements: 1, topics: ['IoT'] };
    else if (path === '/innovation/smart-garden' || path === '/innovation/product/7') data = publicProject;
    else if (path === '/cart/items') { additions.push(req.postDataJSON()); if (rejectAdd) return route.fulfill({ status: 400, json: { message: 'Insufficient stock for product: 7' } }); data = cart; }
    else if (path === '/cart') data = cart;
    else if (path === '/cart/checkout/quote') { quotes.push(req.postDataJSON()); data = { totalItems: 1, totalAmount: 1499, subtotalAmount: 1499 }; }
    else if (path.includes('gateways')) data = [{ gateway: 'RAZORPAY', feePercentage: 0 }];
    else if (path === '/products/active') data = { content: Array.from({length: 12}, (_, i) => ({ ...product, productId: i + 20, name: `Component ${i}`, categoryName: i < 6 ? 'Boards' : 'Sensors', categoryId: i < 6 ? 1 : 2 })), totalElements: 12, totalPages: 1 };
    else if (path === '/products') data = { content: [product], totalElements: 1, totalPages: 1 };
    else if (path === '/products/7/details') data = product;
    else if (path === '/admin/innovation/1/media') { if (req.method() === 'POST' && uploadFails) return route.fulfill({ status: 400, json: { message: 'Image storage is not configured' } }); data = [image]; }
    else if (path === '/admin/innovation/1/preview') data = project;
    else if (path === '/admin/innovation/1/publish') { published = true; project.status = 'PUBLISHED'; project.everPublished = true; project.version++; data = project; }
    else if (path === '/admin/innovation/1/unpublish') { if (deactivateFails) return route.fulfill({ status: 409, json: { message: 'This project changed. Reload it before saving.' } }); project.status = 'DRAFT'; project.version++; data = project; }
    else if (path === '/admin/innovation/1') { if (req.method() === 'PUT') { const body = req.postDataJSON(); savedBodies.push(body); project = { ...project, ...body, version: project.version + 1 }; } data = project; }
    else if (path === '/admin/innovation') {
      if (req.method() === 'POST') { creations++; const body = req.postDataJSON(); project = { ...project, ...body, id: 1, version: 0, status: 'DRAFT', everPublished: false }; data = project; }
      else data = [project];
    }
    return route.fulfill({ json: { data } });
  });
  const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); return page;
}
try {
  const admin = await pageFor('SUPER_ADMIN');
  admin.setDefaultTimeout(6000);
  await admin.goto(`${base}/superadmin/innovation/new?productId=7`);
  await admin.getByLabel('Project title', { exact: true }).fill('Upload from new');
  await admin.getByPlaceholder('smart-garden-controller').fill('upload-from-new');
  const file = { name: 'garden.png', mimeType: 'image/png', buffer: Buffer.from('fixture image') };
  await admin.getByLabel('Upload images', { exact: true }).setInputFiles(file);
  await admin.getByRole('alert').filter({ hasText: 'Image storage is not configured' }).waitFor();
  assert.equal(await admin.getByLabel('Project title', { exact: true }).inputValue(), 'Upload from new');
  await admin.getByLabel('Project title', { exact: true }).fill('Upload retry keeps edits');
  uploadFails = false;
  await admin.getByLabel('Upload images', { exact: true }).setInputFiles(file);
  await admin.waitForURL('**/superadmin/innovation/1/edit');
  await admin.getByLabel('Gallery cover', { exact: true }).selectOption('image-1');
  assert.equal(await admin.getByLabel('Project title', { exact: true }).inputValue(), 'Upload retry keeps edits');
  assert.equal(creations, 1, 'Retry must reuse the saved draft');
  project.status = 'PUBLISHED'; project.everPublished = true;
  await admin.goto(`${base}/superadmin/innovation`);
  await admin.getByRole('button', { name: 'Deactivate innovation', exact: true }).click();
  await admin.getByRole('alert').filter({ hasText: 'This project changed' }).waitFor();
  assert.equal(await admin.getByRole('link', { name: 'View live', exact: true }).count(), 1);
  deactivateFails = false;
  await admin.getByRole('button', { name: 'Deactivate innovation', exact: true }).click();
  await admin.getByText('Inactive', { exact: true }).waitFor();
  assert.equal(await admin.getByRole('link', { name: 'View live', exact: true }).count(), 0);
  const guest = await pageFor(); guest.setDefaultTimeout(6000);
  await guest.goto(base);
  await guest.getByRole('heading', { name: 'Boards', exact: true }).waitFor();
  assert.equal(await guest.getByRole('heading', { name: 'Explore Innovation', exact: true }).count(), 0);
  project.status = 'PUBLISHED';
  await guest.reload();
  await guest.getByRole('heading', { name: 'Explore Innovation', exact: true }).waitFor();
  await guest.getByRole('heading', { name: 'Sensors', exact: true }).waitFor();
  const row = guest.getByRole('region', { name: 'Explore Innovation', exact: true });
  const track = row.locator('.store-card-rail-track');
  await row.getByRole('button', { name: 'Scroll Explore Innovation right', exact: true }).click();
  await guest.waitForFunction(() => document.querySelector('.store-card-rail-track').scrollLeft > 0);
  assert.ok(await track.evaluate(el => el.scrollLeft > 0));
  await row.getByRole('button', { name: 'Scroll Explore Innovation left', exact: true }).click();
  await guest.waitForFunction(() => document.querySelector('.store-card-rail-track').scrollLeft === 0);
  await guest.setViewportSize({ width: 390, height: 844 });
  assert.ok(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await guest.screenshot({ path: join(tmpdir(), 'innovation-home-mobile.png'), fullPage: true });
  await guest.setViewportSize({ width: 1440, height: 1000 });
  await guest.screenshot({ path: join(tmpdir(), 'innovation-home-desktop.png'), fullPage: true });
  await guest.goto(`${base}/search?q=board`);
  await guest.getByRole('heading', { name: /Results for/ }).waitFor();
  assert.equal(await guest.locator('.store-card-rail').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Passed: new-page upload and retry, deactivate failure/success, public visibility, three homepage rails, arrows, mobile layout, search isolation.');
} finally { await browser.close(); }
