import assert from 'node:assert/strict';
import test from 'node:test';
import { breadcrumbJsonLd, graph, productGroupJsonLd, productJsonLd } from './structuredData.js';

const origin = 'https://villpo.com';

test('a product carries price in INR, stock, rating and the return policy', () => {
  const data = productJsonLd({ origin, url: `${origin}/products/flame-sensor-39`, name: 'Flame Sensor', description: 'Detects flame',
    images: ['https://img/large.webp'], sku: 39, category: 'Sensors', price: 39, inStock: true, averageRating: 4.26, reviewCount: 3 });
  assert.equal(data['@type'], 'Product');
  assert.equal(data.sku, '39');
  assert.equal(data.brand, undefined);
  assert.deepEqual(data.offers.price, '39.00');
  assert.equal(data.offers.priceCurrency, 'INR');
  assert.equal(data.offers.availability, 'https://schema.org/InStock');
  assert.equal(data.offers.hasMerchantReturnPolicy.merchantReturnDays, 7);
  assert.equal(data.offers.hasMerchantReturnPolicy.merchantReturnLink, `${origin}/legal/returns`);
  assert.deepEqual(data.aggregateRating, { '@type': 'AggregateRating', ratingValue: 4.3, reviewCount: 3, bestRating: 5, worstRating: 1 });
});

test('no price (coming soon) and no reviews leave those fields out', () => {
  const data = productJsonLd({ origin, url: 'u', name: 'X', price: null, inStock: false, reviewCount: 0 });
  assert.equal(data.offers, undefined);
  assert.equal(data.aggregateRating, undefined);
  assert.equal(data.image, undefined);
});

test('a product group lists every colour with its own price and link', () => {
  const variants = [
    { productId: 106, values: ['Brown'], price: 2199, stockQuantity: 1, image: 'b.webp' },
    { productId: 107, values: ['Black'], price: 2099, stockQuantity: 0, image: 'k.webp' },
  ];
  const data = productGroupJsonLd({ origin, url: `${origin}/our-products/orbi-106`, name: 'Orbi', groupId: 106, brand: 'Villpo',
    options: [{ name: 'Color', values: ['Brown', 'Black'] }], variants, variantUrl: v => `${origin}/our-products/orbi-106?variant=${v.productId}` });
  assert.equal(data['@type'], 'ProductGroup');
  assert.deepEqual(data.variesBy, ['https://schema.org/color']);
  assert.equal(data.hasVariant.length, 2);
  assert.equal(data.hasVariant[1].name, 'Orbi – Black');
  assert.equal(data.hasVariant[1].color, 'Black');
  assert.equal(data.hasVariant[1].offers.price, '2099.00');
  assert.equal(data.hasVariant[1].offers.availability, 'https://schema.org/OutOfStock');
  assert.equal(data.hasVariant[1].offers.url, `${origin}/our-products/orbi-106?variant=107`);
});

test('breadcrumbs and graph', () => {
  const crumbs = breadcrumbJsonLd(origin, [{ name: 'Home', path: '/' }, { name: 'Sensors', path: '/search?category=2' }, { name: 'Flame Sensor' }]);
  assert.equal(crumbs.itemListElement[1].item, `${origin}/search?category=2`);
  assert.equal(crumbs.itemListElement[2].item, undefined);
  assert.deepEqual(graph(null, crumbs)['@graph'], [crumbs]);
});
