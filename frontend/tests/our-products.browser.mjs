// Read-only fixture workflow for the Our Products page and superadmin editor. All API calls are mocked.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const base = process.env.STOREFRONT_URL || 'http://127.0.0.1:5183';
const svg = (color, label) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="100%" height="100%" fill="${color}"/><text x="50%" y="50%" font-size="48" fill="white" text-anchor="middle" font-family="sans-serif">${label}</text></svg>`)}`;
const image = (id, color) => ({ uploadId: id, thumbnailUrl: svg(color, id), mediumUrl: svg(color, id), largeUrl: svg(color, id), processingStatus: 'READY' });
const product = { productId: 7, name: 'Villpo ESP32 Dev Board', description: 'Board', price: 899, maxPrice: 1199, priceVaries: true, gstPercentage: 18, hsnCode: '8473', weightKg: 0.05, stockQuantity: 15, isActive: true, averageRating: 4.4, reviewCount: 23, purchaserCount: 1520, categoryId: 3, categoryName: 'Microcontrollers', categoryImageUrl: svg('#2f6fb0', 'MCU') };
// Color: Black (in stock), Red (sold out), Yellow (dearer, own photo).
const variant = (id, productId, color, price, stock, extra = {}) => ({ id, productId, values: [color], name: `Villpo ESP32 Dev Board (${color})`, price, maxPrice: price === 899 ? 1199 : price, stockQuantity: stock, isActive: true, imageIds: [], images: [], image: null, averageRating: 0, reviewCount: 0, purchaserCount: 0, manufacturingCost: 400, ...extra });
const variants = [variant(11, 7, 'Black', 899, 12), variant(12, 9, 'Red', 899, 0), variant(13, 10, 'Yellow', 949, 3, { imageIds: ['p3'], images: [image('p3', '#b0702f')], image: image('p3', '#b0702f') })];
const item = {
  id: 1, productId: 7, name: 'Villpo ESP32 Dev Board', developedBy: 'Asha, Ravi Kumar', developers: ['Asha', 'Ravi Kumar'],
  options: [{ name: 'Color', values: ['Black', 'Red', 'Yellow'] }], variants,
  about: 'Designed and assembled in our lab.\n\nDual-core ESP32 with USB-C, onboard battery charger and a breadboard-friendly footprint. '.repeat(6),
  mainImageId: 'main', mainImage: image('main', '#1a7f5a'), galleryImageIds: ['p1', 'p2', 'p3'],
  gallery: [image('p1', '#335c81'), image('p2', '#8a4f7d'), image('p3', '#b0702f')],
  youtubeUrl: 'https://youtube.com/shorts/dQw4w9WgXcQ', videoOrientation: 'VERTICAL', displayOrder: 1, published: true, product,
  storyTitle: 'Inside the board',
  storyBlocks: [
    { imageId: 'p1', image: image('p1', '#335c81'), title: 'Dual-core power', text: 'Two cores at 240 MHz for Wi-Fi and your code.', layout: 'IMAGE_LEFT', theme: 'LIGHT' },
    { imageId: 'p2', image: image('p2', '#8a4f7d'), title: 'USB-C and battery charging', text: 'Plug in and program; charge a Li-ion cell on board.', layout: 'IMAGE_RIGHT', theme: 'DARK' },
    { imageId: 'p3', image: image('p3', '#b0702f'), title: null, text: null, layout: 'FULL', theme: 'LIGHT' },
  ],
};
const other = { ...item, id: 2, productId: 8, name: 'Villpo Sensor Hat', options: [], variants: [variant(21, 8, '', 499, 4, { values: [] })], developers: ['Villpo R&D'], mainImage: image('o', '#6b4bb0'), product: { ...product, productId: 8, name: 'Villpo Sensor Hat', reviewCount: 0, priceVaries: false } };
const related = { productId: 21, name: 'ATmega328P', price: 210, maxPrice: 250, stockQuantity: 40, isActive: true, categoryId: 3, categoryName: 'Microcontrollers', averageRating: 0, reviewCount: 0, purchaserCount: 0 };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const errors = [];
  const guest = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await guest.route('**/api/**', route => {
    const url = new URL(route.request().url());
    if (!url.pathname.startsWith('/api/')) return route.continue();
    if (['/api/our-products/7', '/api/our-products/9'].includes(url.pathname)) return route.fulfill({ json: { data: item } });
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
  // Black has no photos of its own: video + the two general photos; Yellow's photo is hidden.
  assert.equal(await page.locator('.op-thumb').count(), 3);
  assert.match(await page.locator('.op-thumb').first().getAttribute('class'), /is-video/);
  assert.match(await page.locator('.op-stage-photo img').getAttribute('src'), /p1/);
  await page.getByRole('heading', { name: 'About this product' }).waitFor();
  await page.getByRole('button', { name: 'Read more' }).click();
  await page.getByRole('button', { name: 'Show less' }).waitFor();
  await page.getByText('to read verified customer reviews').waitFor();
  // Banner section after About, with its own heading.
  await page.getByRole('heading', { name: 'Inside the board' }).waitFor();
  assert.equal(await page.locator('.op-story-block').count(), 3);
  assert.match(await page.locator('.op-story-block').nth(1).getAttribute('class'), /is-image_right is-dark/);
  await page.getByRole('heading', { name: 'Dual-core power' }).waitFor();
  // Product sliders at the bottom.
  await page.getByRole('heading', { name: 'Similar products' }).waitFor();
  await page.getByRole('heading', { name: 'More from us' }).waitFor();
  await page.getByText('Villpo Sensor Hat').waitFor();
  await page.getByRole('button', { name: 'Scroll More from us right' }).waitFor();
  await page.screenshot({ path: join(tmpdir(), 'our-product-desktop.png'), fullPage: true });

  await page.getByRole('button', { name: 'Show photo 2' }).click();
  await page.getByRole('button', { name: 'Enlarge photo 2 of 2' }).click();
  await page.locator('.op-viewer-count', { hasText: '2 / 2' }).waitFor();
  await page.keyboard.press('ArrowRight');
  await page.locator('.op-viewer-count', { hasText: '1 / 2' }).waitFor();
  await page.screenshot({ path: join(tmpdir(), 'our-product-viewer.png') });
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.op-viewer').count(), 0);

  await page.getByRole('button', { name: 'Show video' }).click();
  await page.getByRole('button', { name: 'Play Villpo ESP32 Dev Board video' }).click();
  assert.match(await page.locator('.op-video iframe').getAttribute('src'), /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);

  // Colour options: Black is preselected (first in stock); Red is sold out; Yellow has its own price and photo.
  const color = name => page.getByRole('button', { name, exact: true });
  assert.equal(await color('Black').getAttribute('aria-pressed'), 'true');
  assert.match(await color('Red').getAttribute('class'), /is-soldout/);
  await color('Red').click();
  await page.waitForURL(/variant=9/);
  await page.getByRole('button', { name: 'Out of Stock', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Out of Stock', exact: true }).isDisabled(), true);
  assert.equal(await page.getByRole('button', { name: 'Buy now' }).isDisabled(), true);
  await color('Yellow').click();
  await page.waitForURL(/variant=10/);
  await page.locator('.op-price strong', { hasText: '949' }).waitFor();
  await page.getByText('For Yellow').waitFor();
  // Yellow's own photo leads the gallery, and Yellow's swatch shows it.
  assert.match(await page.locator('.op-stage-photo img').getAttribute('src'), /p3/);
  assert.equal(await page.locator('.op-thumb').count(), 4);
  assert.match(await color('Yellow').locator('img').getAttribute('src'), /p3/);
  await page.screenshot({ path: join(tmpdir(), 'our-product-variant.png') });

  await page.getByRole('button', { name: 'Buy now' }).click();
  await page.waitForURL(/\/login\?returnTo=%2Four-products%2F7%3Fvariant%3D10/);

  // A catalog or cart link to a variant's product id opens that variant.
  await page.goto(`${base}/our-products/9`);
  await color('Red').waitFor();
  assert.equal(await color('Red').getAttribute('aria-pressed'), 'true');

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
  await page.locator('.op-card').nth(1).waitFor();
  assert.equal(await page.locator('.op-card').count(), 2);
  await page.getByText('From', { exact: false }).first().waitFor();
  await page.screenshot({ path: join(tmpdir(), 'our-product-gallery.png'), fullPage: true });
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
    if (url.pathname === '/api/categories') return route.fulfill({ json: { data: [{ categoryId: 3, categoryName: 'Microcontrollers' }, { categoryId: 4, categoryName: 'Sensors' }] } });
    if (url.pathname === '/api/products/7/images') return route.fulfill({ json: { data: [item.mainImage, ...item.gallery] } });
    return route.fulfill({ json: { data: [] } });
  });
  const adminPage = await admin.newPage(); adminPage.on('pageerror', e => errors.push(e.message));
  await adminPage.goto(`${base}/superadmin/our-products`);
  await adminPage.getByRole('link', { name: 'Edit →' }).first().waitFor();
  assert.equal(await adminPage.getByText('Draft', { exact: true }).count(), 1);
  await adminPage.screenshot({ path: join(tmpdir(), 'our-product-admin-list.png'), fullPage: true });
  await adminPage.getByText('3 variants (Color)', { exact: false }).waitFor();
  await adminPage.goto(`${base}/superadmin/our-products/1/edit`);
  await adminPage.getByLabel('Developed by').waitFor();
  assert.equal(await adminPage.getByLabel('Product name *').inputValue(), 'Villpo ESP32 Dev Board');
  assert.equal(await adminPage.getByLabel('Category *').inputValue(), '3');
  assert.equal(await adminPage.getByLabel('HSN code *').inputValue(), '8473');
  // Variants: one row per colour, with a margin from the manufacturing cost.
  assert.equal(await adminPage.locator('.opa-variants tbody tr').count(), 3);
  await adminPage.locator('.opa-variants tbody tr', { hasText: 'Black' }).getByText('₹499').waitFor();
  await adminPage.getByLabel('Red selling price').fill('919');
  await adminPage.getByLabel('Red stock').fill('5');
  await adminPage.getByText('+5 made at ₹400').waitFor();
  await adminPage.getByLabel('Add Color values').fill('Blue');
  await adminPage.getByLabel('Add Color values').press('Enter');
  await adminPage.locator('.opa-variants tbody tr', { hasText: 'Blue' }).waitFor();
  await adminPage.getByLabel('Blue stock').fill('2');
  await adminPage.getByRole('button', { name: 'Yellow', exact: true }).click();
  await adminPage.getByLabel('Rename Yellow').fill('Sunny Yellow');
  await adminPage.getByLabel('Rename Yellow').press('Enter');
  await adminPage.getByLabel('Sunny Yellow selling price').waitFor();
  assert.equal(await adminPage.getByLabel('Photo 4 shown for').inputValue(), 'Sunny Yellow');
  await adminPage.getByLabel('Photo 2 shown for').selectOption('Red');
  await adminPage.getByLabel('Red photos').locator('img').waitFor();
  await adminPage.screenshot({ path: join(tmpdir(), 'our-product-editor-variants.png'), fullPage: true });
  // Banner section: rename it, edit a block, add one, move it up.
  await adminPage.getByLabel('Section heading').fill('Why makers love it');
  await adminPage.getByLabel('Block 2 heading').fill('USB-C, ready to code');
  await adminPage.getByRole('button', { name: '+ Add banner block' }).click();
  await adminPage.getByLabel('Block 4 heading').fill('What is in the box');
  await adminPage.getByLabel('Block 4 photo').selectOption({ label: 'Photo 1' });
  await adminPage.getByRole('button', { name: 'Move block 4 up' }).click();
  await adminPage.locator('.opa-story').nth(2).screenshot({ path: join(tmpdir(), 'our-product-editor-story.png') });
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
  assert.equal(saved.categoryId, 3);
  assert.deepEqual(saved.optionNames, ['Color']);
  assert.deepEqual(saved.variants.map(v => [v.id, v.values[0], v.price, v.stockQuantity, v.expectedStockQuantity]),
    [[11, 'Black', 899, 12, 12], [12, 'Red', 919, 5, 0], [13, 'Sunny Yellow', 949, 3, 3], [null, 'Blue', 899, 2, null]]);
  assert.deepEqual(saved.variants.map(v => v.imageIds), [[], ['p1'], ['p3'], []]);
  assert.equal(saved.storyTitle, 'Why makers love it');
  assert.deepEqual(saved.storyBlocks.map(b => [b.imageId, b.title, b.layout]),
    [['p1', 'Dual-core power', 'IMAGE_LEFT'], ['p2', 'USB-C, ready to code', 'IMAGE_RIGHT'], ['main', 'What is in the box', 'IMAGE_LEFT'], ['p3', null, 'FULL']]);
  assert.equal(saved.variants[3].manufacturingCost, 400);

  assert.deepEqual(errors, []);
  console.log(`Our Products browser checks passed. Screenshots in ${tmpdir()}`);
} finally { await browser.close(); }
