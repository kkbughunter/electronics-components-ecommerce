// Read-only fixture workflow for the Our Products page and superadmin editor. All API calls are mocked.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const base = process.env.STOREFRONT_URL || 'http://127.0.0.1:5183';
const svg = (color, label) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="100%" height="100%" fill="${color}"/><text x="50%" y="50%" font-size="48" fill="white" text-anchor="middle" font-family="sans-serif">${label}</text></svg>`)}`;
const image = (id, color) => ({ uploadId: id, thumbnailUrl: svg(color, id), mediumUrl: svg(color, id), largeUrl: svg(color, id), processingStatus: 'READY' });
const product = { productId: 7, name: 'Villpo ESP32 Dev Board', description: 'Board', price: 899, maxPrice: 1199, gstPercentage: 18, stockQuantity: 12, isActive: true, averageRating: 4.4, reviewCount: 23, purchaserCount: 1520, categoryId: 3, categoryName: 'Microcontrollers', categoryImageUrl: svg('#2f6fb0', 'MCU') };
const item = {
  id: 1, productId: 7, developedBy: 'Asha, Ravi Kumar', developers: ['Asha', 'Ravi Kumar'],
  about: 'Designed and assembled in our lab.\n\nDual-core ESP32 with USB-C, onboard battery charger and a breadboard-friendly footprint. '.repeat(4),
  mainImageId: 'main', mainImage: image('main', '#1a7f5a'), galleryImageIds: ['p1', 'p2', 'p3'],
  gallery: [image('p1', '#335c81'), image('p2', '#8a4f7d'), image('p3', '#b0702f')],
  youtubeUrl: 'https://youtube.com/shorts/dQw4w9WgXcQ', videoOrientation: 'VERTICAL', displayOrder: 1, published: true, product,
};
const other = { ...item, id: 2, productId: 8, developers: ['Villpo R&D'], mainImage: image('o', '#6b4bb0'), product: { ...product, productId: 8, name: 'Villpo Sensor Hat', reviewCount: 0 } };
const related = { productId: 21, name: 'ATmega328P', price: 210, maxPrice: 250, stockQuantity: 40, isActive: true, categoryId: 3, categoryName: 'Microcontrollers', averageRating: 0, reviewCount: 0, purchaserCount: 0 };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const errors = [];
  const guest = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await guest.route('**/api/**', route => {
    const url = new URL(route.request().url());
    if (!url.pathname.startsWith('/api/')) return route.continue();
    if (url.pathname === '/api/our-products/7') return route.fulfill({ json: { data: item } });
    if (url.pathname === '/api/our-products/404') return route.fulfill({ status: 404, json: { message: 'Product not found' } });
    if (url.pathname === '/api/our-products') return route.fulfill({ json: { data: [item, other] } });
    if (url.pathname === '/api/products/category/3/active') return route.fulfill({ json: { data: { content: [related], totalElements: 1, totalPages: 1 } } });
    if (url.pathname === '/api/innovation') return route.fulfill({ json: { data: { items: [] } } });
    return route.fulfill({ json: { data: [] } });
  });
  const page = await guest.newPage(); page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${base}/our-products/7`);
  await page.getByRole('heading', { level: 1, name: 'Villpo ESP32 Dev Board' }).waitFor().catch(async error => { console.log(await page.locator('body').innerText(), errors); throw error; });
  await page.getByText('Ravi Kumar', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Add to Cart' }).isEnabled(), true);
  assert.equal(await page.getByRole('button', { name: 'Buy now' }).isEnabled(), true);
  await page.getByText('1K+', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Microcontrollers' }).waitFor();
  const media = page.locator('.op-media-item');
  assert.equal(await media.count(), 4);
  assert.match(await media.first().getAttribute('class'), /op-video is-vertical/);
  await page.getByRole('heading', { name: 'About this product' }).waitFor();
  await page.getByRole('button', { name: 'Read more' }).click();
  await page.getByRole('button', { name: 'Show less' }).waitFor();
  await page.getByText('to read verified customer reviews').waitFor();
  await page.getByRole('heading', { name: 'More from us' }).waitFor();
  await page.getByText('Villpo Sensor Hat').waitFor();
  await page.getByRole('heading', { name: 'Related components' }).waitFor();
  await page.screenshot({ path: join(tmpdir(), 'our-product-desktop.png'), fullPage: true });

  await page.getByRole('button', { name: 'View photo 2 of 3' }).click();
  await page.getByText('2 / 3', { exact: true }).waitFor();
  await page.keyboard.press('ArrowRight');
  await page.getByText('3 / 3', { exact: true }).waitFor();
  await page.screenshot({ path: join(tmpdir(), 'our-product-viewer.png') });
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.op-viewer').count(), 0);

  await page.getByRole('button', { name: 'Play Villpo ESP32 Dev Board video' }).click();
  assert.match(await page.locator('.op-video iframe').getAttribute('src'), /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);

  await page.getByRole('button', { name: 'Buy now' }).click();
  await page.waitForURL(/\/login\?returnTo=%2Four-products%2F7/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/our-products/7`);
  await page.getByRole('heading', { level: 1, name: 'Villpo ESP32 Dev Board' }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.screenshot({ path: join(tmpdir(), 'our-product-mobile.png'), fullPage: true });

  await page.goto(`${base}/our-products/404`);
  await page.getByText('This product is not available.').waitFor();
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${base}/our-products`);
  await page.getByRole('heading', { name: 'Our Products' }).waitFor();
  await page.locator('.op-tile').nth(1).waitFor();
  assert.equal(await page.locator('.op-tile').count(), 2);
  await page.goto(`${base}/`);
  await page.getByRole('heading', { name: 'Our Products' }).waitFor();
  await page.screenshot({ path: join(tmpdir(), 'our-product-home.png') });

  const admin = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await admin.addInitScript(token => { localStorage.setItem('rememberMe', 'true'); localStorage.setItem('accessToken', token); },
    `test.${Buffer.from(JSON.stringify({ sub: '1', roles: ['SUPER_ADMIN'], exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.test`);
  let saved = null;
  await admin.route('**/api/**', route => {
    const url = new URL(route.request().url());
    if (!url.pathname.startsWith('/api/')) return route.continue();
    if (url.pathname === '/api/admin/our-products/1' && route.request().method() === 'PUT') { saved = route.request().postDataJSON(); return route.fulfill({ json: { data: { ...item, ...saved } } }); }
    if (url.pathname === '/api/admin/our-products/1') return route.fulfill({ json: { data: item } });
    if (url.pathname === '/api/admin/our-products') return route.fulfill({ json: { data: [item, { ...other, published: false }] } });
    if (url.pathname === '/api/products') return route.fulfill({ json: { data: { content: [product] } } });
    if (url.pathname === '/api/products/7/details') return route.fulfill({ json: { data: product } });
    if (url.pathname === '/api/products/7/images') return route.fulfill({ json: { data: [item.mainImage, ...item.gallery] } });
    return route.fulfill({ json: { data: [] } });
  });
  const adminPage = await admin.newPage(); adminPage.on('pageerror', e => errors.push(e.message));
  await adminPage.goto(`${base}/superadmin/our-products`);
  await adminPage.getByRole('link', { name: 'Edit →' }).first().waitFor();
  assert.equal(await adminPage.getByText('Draft', { exact: true }).count(), 1);
  await adminPage.screenshot({ path: join(tmpdir(), 'our-product-admin-list.png'), fullPage: true });
  await adminPage.goto(`${base}/superadmin/our-products/1/edit`);
  await adminPage.getByLabel('Developed by').waitFor();
  assert.equal(await adminPage.getByLabel('Developed by').inputValue(), 'Asha, Ravi Kumar');
  await adminPage.getByLabel('Developed by').fill('Asha, Ravi Kumar, Meena');
  await adminPage.locator('.opa-order li').nth(2).getByRole('button', { name: 'Move earlier' }).click();
  await adminPage.getByLabel('Vertical (9:16, Shorts)').waitFor();
  await adminPage.getByLabel('YouTube link').fill('not a link');
  assert.equal(await adminPage.getByRole('button', { name: 'Save' }).isDisabled(), true);
  await adminPage.getByLabel('YouTube link').fill('https://youtu.be/dQw4w9WgXcQ');
  await adminPage.getByLabel('Horizontal (16:9)').check();
  await adminPage.screenshot({ path: join(tmpdir(), 'our-product-editor.png'), fullPage: true });
  await adminPage.getByRole('button', { name: 'Save' }).click();
  await adminPage.getByText('Saved and published.').waitFor();
  assert.deepEqual(saved.galleryImageIds, ['p1', 'p3', 'p2']);
  assert.equal(saved.developedBy, 'Asha, Ravi Kumar, Meena');
  assert.equal(saved.videoOrientation, 'HORIZONTAL');
  assert.equal(saved.productId, 7);

  assert.deepEqual(errors, []);
  console.log(`Our Products browser checks passed. Screenshots in ${tmpdir()}`);
} finally { await browser.close(); }
