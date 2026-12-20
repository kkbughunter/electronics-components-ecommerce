// Readable product URLs, link-preview tags and Google product data (JSON-LD), with mocked APIs.
// Old /products/<id> and /our-products/<variant id> links move to /products/<name>-<id>; each page sets its own
// title, description, canonical URL, Open Graph price/photo and schema.org Product / ProductGroup data.
// Usage: STOREFRONT_URL=http://127.0.0.1:5173 node tests/seo.browser.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const base = process.env.STOREFRONT_URL || 'http://127.0.0.1:5173';
const img = name => ({ uploadId: name, processingStatus: 'READY', largeUrl: `https://img.test/${name}/large.webp`, mediumUrl: `https://img.test/${name}/medium.webp`, thumbnailUrl: `https://img.test/${name}/thumb.webp` });
const catalog = { productId: 39, name: 'Flame Sensor Module', description: '**Detects** flame\n- 3.3V to 5V', price: 39, maxPrice: 49, gstPercentage: 18, stockQuantity: 4, isActive: true, categoryId: 2, categoryName: 'Sensors', mainImageUploadId: 'flame', images: [img('flame')], averageRating: 4.5, reviewCount: 2, purchaserCount: 7 };
const variant = (productId, color, price, image) => ({ id: productId, productId, values: [color], name: `Orbi (${color})`, price, maxPrice: 2599, stockQuantity: 1, isActive: true, imageIds: [image], images: [img(image)], image: img(image), averageRating: 0, reviewCount: 0 });
const orbi = {
  id: 5, productId: 106, name: 'Orbi the Pre-Build Desk Buddy | Desk Companion', developers: ['Asha'], about: 'A tiny desk robot.', mainImage: img('orbi'), gallery: [img('orbi')],
  comingSoon: false, options: [{ name: 'Color', values: ['Brown', 'Black'] }],
  variants: [variant(106, 'Brown', 2199, 'brown'), variant(107, 'Black', 2099, 'black')],
  product: { productId: 106, name: 'Orbi the Pre-Build Desk Buddy | Desk Companion', price: 2099, maxPrice: 2599, priceVaries: true, gstPercentage: 18, stockQuantity: 2, isActive: true, averageRating: 0, reviewCount: 0, categoryId: 2, categoryName: 'Sensors' },
  storyBlocks: [],
};

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext();
await context.route('**/*', route => {
  const url = new URL(route.request().url());
  if (!url.pathname.startsWith('/api/')) return route.continue();
  const p = url.pathname.replace(/^\/api/, '');
  const ok = data => route.fulfill({ json: { data } });
  const missing = () => route.fulfill({ status: 404, json: { message: 'Not found' } });
  if (p === '/products/39/details') return ok(catalog);
  if (p === '/our-products/106' || p === '/our-products/107') return ok(orbi);
  if (p.startsWith('/our-products/')) return missing();
  if (p === '/our-products') return ok([orbi]);
  if (p.startsWith('/innovation/product/')) return missing();
  if (p === '/innovation/links') return ok({});
  if (p === '/categories') return ok([{ categoryId: 2, categoryName: 'Sensors' }]);
  if (p.startsWith('/products/active') || p.startsWith('/products/category')) return ok({ content: [], page: 0, totalElements: 0, totalPages: 0, first: true, last: true });
  return ok([]);
});

async function head(page) {
  return page.evaluate(() => ({
    title: document.title,
    canonical: document.querySelector('link[rel=canonical]')?.href ?? null,
    description: document.querySelector('meta[name=description]')?.content,
    ogUrl: document.querySelector('meta[property="og:url"]')?.content ?? null,
    ogImage: document.querySelector('meta[property="og:image"]')?.content,
    price: document.querySelector('meta[property="product:price:amount"]')?.content ?? null,
    robots: document.querySelector('meta[name=robots]')?.content,
    ld: JSON.parse(document.getElementById('page-structured-data')?.textContent || 'null'),
    canonicalCount: document.querySelectorAll('link[rel=canonical]').length,
    descriptionCount: document.querySelectorAll('meta[name=description]').length,
  }));
}

const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));

// 1. Catalog product: old id URL moves to the readable URL; head + JSON-LD describe the product.
await page.goto(`${base}/products/39`);
await page.waitForURL(`${base}/products/flame-sensor-module-39`);
await page.waitForFunction(() => document.getElementById('page-structured-data'));
let h = await head(page);
console.log('catalog', JSON.stringify({ ...h, ld: undefined }, null, 1));
assert.equal(h.canonical, `${base}/products/flame-sensor-module-39`);
assert.equal(h.ogUrl, h.canonical);
assert.match(h.title, /^Flame Sensor Module – Buy Online at ₹39 \| Villpo Store$/);
assert.equal(h.price, '39.00');
assert.equal(h.ogImage, 'https://img.test/flame/large.webp');
assert.equal(h.canonicalCount, 1); assert.equal(h.descriptionCount, 1);
const prod = h.ld['@graph'][0];
assert.equal(prod['@type'], 'Product'); assert.equal(prod.offers.price, '39.00'); assert.equal(prod.offers.priceCurrency, 'INR');
assert.equal(prod.aggregateRating.reviewCount, 2);
assert.equal(h.ld['@graph'][1].itemListElement[1].name, 'Sensors');

// 2. Old in-house URL with a variant id: moves to the readable page with that colour chosen.
await page.goto(`${base}/our-products/107`);
await page.waitForURL(u => u.pathname === '/our-products/orbi-the-pre-build-desk-buddy-desk-companion-106' && u.searchParams.get('variant') === '107');
await page.waitForFunction(() => document.title.includes('2,099'));
h = await head(page);
console.log('our product', JSON.stringify({ ...h, ld: undefined }, null, 1));
assert.equal(h.canonical, `${base}/our-products/orbi-the-pre-build-desk-buddy-desk-companion-106`);
assert.equal(h.price, '2099.00');
assert.equal(h.ogImage, 'https://img.test/black/large.webp');
const group = h.ld['@graph'][0];
assert.equal(group['@type'], 'ProductGroup');
assert.deepEqual(group.hasVariant.map(v => [v.color, v.offers.price]), [['Brown', '2199.00'], ['Black', '2099.00']]);
assert.ok(await page.getByRole('button', { name: /^Share / }).isVisible());

// 3. Switching colour updates the price in the head; leaving the page restores the site defaults.
await page.getByRole('button', { name: /Brown/ }).click();
await page.waitForFunction(() => document.querySelector('meta[property="product:price:amount"]')?.content === '2199.00');
await page.goto(`${base}/our-products`);
await page.waitForFunction(() => document.title.startsWith('Our Products'));
h = await head(page);
assert.equal(h.canonical, `${base}/our-products`);
assert.equal(h.price, null);
assert.equal(h.ld, null);

// 4. Search results are not indexed; category pages are, at one URL.
await page.goto(`${base}/search?q=esp32`);
await page.waitForFunction(() => document.querySelector('meta[name=robots]')?.content === 'noindex, follow');
assert.equal((await head(page)).canonical, null);
await page.goto(`${base}/?category=2`);
await page.waitForFunction(() => document.title.startsWith('Buy Sensors'));
assert.equal((await head(page)).canonical, `${base}/search?category=2`);

// 5. Product links on cards use readable URLs.
await page.goto(`${base}/`);
await page.waitForSelector('a[href^="/our-products/orbi-the-pre-build-desk-buddy-desk-companion-106"]');
assert.equal((await head(page)).canonical, `${base}/`);

assert.deepEqual(errors, []);
console.log('ALL SEO CHECKS PASSED');
await browser.close();

