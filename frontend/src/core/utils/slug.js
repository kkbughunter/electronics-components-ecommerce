// Readable product URLs: "/products/raspberry-pi-4-model-b-76". The name is for people and search engines;
// the trailing id is what the page loads, so renaming a product never breaks an old link.
// Keep in sync with backend common/util/Slugs.java.

const MAX_SLUG = 80;

export function slugify(text) {
  let slug = String(text ?? '')
    .normalize('NFKD').replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length > MAX_SLUG) {
    slug = slug.slice(0, MAX_SLUG);
    const cut = slug.lastIndexOf('-');
    if (cut > MAX_SLUG / 2) slug = slug.slice(0, cut);
    slug = slug.replace(/-+$/, '');
  }
  return slug;
}

export function slugWithId(name, id) {
  const slug = slugify(name);
  return slug ? `${slug}-${id}` : String(id);
}

/** "raspberry-pi-4-76" → "76", "76" → "76"; anything without a trailing id → null. */
export function idFromSlug(param) {
  const match = /(?:^|-)(\d{1,18})$/.exec(String(param ?? ''));
  return match ? match[1] : null;
}

export const productPath = product => `/products/${slugWithId(product?.name, product?.productId)}`;

/** An Our Product page; a variant other than the default opens with that option chosen. */
export function ourProductPath(item, variantProductId) {
  const productId = item?.productId ?? item?.product?.productId;
  const name = item?.product?.name ?? item?.name;
  const base = `/our-products/${slugWithId(name, productId)}`;
  return variantProductId != null && String(variantProductId) !== String(productId) ? `${base}?variant=${variantProductId}` : base;
}
