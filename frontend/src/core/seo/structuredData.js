// schema.org JSON-LD for Google product results (name, photo, price in ₹, stock, rating) and breadcrumbs.
// The return policy mirrors /legal/returns: 7 days from delivery, item sent back by post at the customer's cost.

export const STORE_NAME = 'Villpo Store';
export const IN_HOUSE_BRAND = 'Villpo';

const money = value => Number(value).toFixed(2);
const availability = inStock => `https://schema.org/${inStock ? 'InStock' : 'OutOfStock'}`;
const compact = object => Object.fromEntries(Object.entries(object).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length)));

export function returnPolicy(origin) {
  return {
    '@type': 'MerchantReturnPolicy',
    applicableCountry: 'IN',
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays: 7,
    returnMethod: 'https://schema.org/ReturnByMail',
    returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility',
    merchantReturnLink: `${origin}/legal/returns`,
  };
}

export function offer({ origin, url, price, inStock }) {
  if (price == null || !(Number(price) > 0)) return null;
  return {
    '@type': 'Offer',
    url,
    priceCurrency: 'INR',
    price: money(price),
    availability: availability(inStock),
    itemCondition: 'https://schema.org/NewCondition',
    seller: { '@type': 'Organization', name: STORE_NAME },
    hasMerchantReturnPolicy: returnPolicy(origin),
  };
}

function rating(value, count) {
  const reviews = Number(count || 0);
  if (!reviews || !(Number(value) > 0)) return null;
  return { '@type': 'AggregateRating', ratingValue: Number(Number(value).toFixed(1)), reviewCount: reviews, bestRating: 5, worstRating: 1 };
}

/** A single product: catalog components and in-house products with one variant. */
export function productJsonLd({ origin, url, name, description, images, sku, category, brand, price, inStock, averageRating, reviewCount }) {
  return compact({
    '@type': 'Product',
    '@id': `${url}#product`,
    name,
    description,
    image: images,
    sku: sku != null ? String(sku) : null,
    category,
    brand: brand ? { '@type': 'Brand', name: brand } : null,
    url,
    offers: offer({ origin, url, price, inStock }),
    aggregateRating: rating(averageRating, reviewCount),
  });
}

const VARIES_BY = { color: 'color', colour: 'color', size: 'size', material: 'material', pattern: 'pattern' };

/**
 * An in-house product with options: a ProductGroup whose variants each carry their own price, photo and stock,
 * so Google can show the right price for every colour.
 */
export function productGroupJsonLd({ origin, url, name, description, images, groupId, category, brand, options, variants, variantUrl, averageRating, reviewCount }) {
  const props = (options || []).map(o => VARIES_BY[String(o.name).trim().toLowerCase()] || null);
  return compact({
    '@type': 'ProductGroup',
    '@id': `${url}#product`,
    name,
    description,
    image: images,
    url,
    brand: brand ? { '@type': 'Brand', name: brand } : null,
    category,
    productGroupID: String(groupId),
    variesBy: props.filter(Boolean).map(p => `https://schema.org/${p}`),
    aggregateRating: rating(averageRating, reviewCount),
    hasVariant: (variants || []).map(v => {
      const link = variantUrl(v);
      const extra = {};
      props.forEach((p, i) => { if (p && v.values?.[i]) extra[p] = v.values[i]; });
      return compact({
        '@type': 'Product',
        name: v.values?.length ? `${name} – ${v.values.join(' / ')}` : name,
        sku: String(v.productId),
        url: link,
        image: v.image,
        ...extra,
        offers: offer({ origin, url: link, price: v.price, inStock: v.isActive !== false && Number(v.stockQuantity) > 0 }),
      });
    }),
  });
}

export function breadcrumbJsonLd(origin, crumbs) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.filter(c => c?.name).map((c, i) => compact({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: c.path ? new URL(c.path, origin).href : null,
    })),
  };
}

export const graph = (...nodes) => ({ '@context': 'https://schema.org', '@graph': nodes.filter(Boolean) });
