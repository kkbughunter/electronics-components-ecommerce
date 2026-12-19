import { videoEmbed } from '../innovation/model.js';

export const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value || 0));

/** Discount on the MRP, rounded: 899 of 1199 -> 25. */
export const savePercent = (price, maxPrice) => {
  const p = Number(price), m = Number(maxPrice);
  return m > p && m > 0 ? Math.round((m - p) / m * 100) : 0;
};

export const imageSrc = (image, size = 'large') => {
  if (!image) return undefined;
  const order = size === 'thumb' ? ['thumbnailUrl', 'mediumUrl', 'largeUrl'] : size === 'medium' ? ['mediumUrl', 'largeUrl', 'thumbnailUrl'] : ['largeUrl', 'mediumUrl', 'thumbnailUrl'];
  for (const key of order) if (image[key]) return image[key];
  return undefined;
};

/** "Asha, Ravi Kumar ,, " -> ["Asha", "Ravi Kumar"] */
export const developerNames = text => (text || '').split(',').map(name => name.trim()).filter(Boolean);

/** Play Store-style purchase counts: 7 -> "7", 1234 -> "1K+", 56000 -> "50K+" */
export function compactCount(value) {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  if (n < 1000) return String(n);
  const steps = [[1e7, 'Cr'], [1e5, 'L'], [1e3, 'K']];
  for (const [unit, suffix] of steps) {
    if (n >= unit) {
      const whole = Math.floor(n / unit);
      const rounded = whole >= 10 ? Math.floor(whole / 10) * 10 : whole;
      return `${rounded}${suffix}+`;
    }
  }
  return String(n);
}

/** Slider items: optional video first, then photos in the saved order. */
export function mediaItems(data) {
  const items = [];
  const embed = data?.youtubeUrl ? videoEmbed(data.youtubeUrl) : null;
  if (embed) items.push({ type: 'video', key: 'video', embed, orientation: data.videoOrientation === 'VERTICAL' ? 'vertical' : 'horizontal' });
  for (const image of data?.gallery || []) items.push({ type: 'image', key: image.uploadId, image });
  return items;
}

// ---- options and variants (admin editor) ----

export const MAX_OPTIONS = 3;

const same = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
let keySeed = 0;
const optionKey = () => `opt${Date.now().toString(36)}${(keySeed++).toString(36)}`;

/** "Black, red ,, Black" -> ["Black", "red"] (trimmed, case-insensitive unique). */
export function parseValues(text) {
  const result = [];
  for (const value of String(text || '').split(',').map(v => v.trim()).filter(Boolean)) {
    if (!result.some(existing => same(existing, value))) result.push(value);
  }
  return result;
}

export const newVariant = (template = {}) => ({
  id: null, productId: null, choices: {}, price: template.price ?? '', maxPrice: template.maxPrice ?? '',
  manufacturingCost: template.manufacturingCost ?? '', stockQuantity: '0', loadedStock: null, imageIds: [], active: true,
});

export const emptyForm = () => ({
  name: '', categoryId: '', gstPercentage: '18', hsnCode: '', weightKg: '', widthCm: '', heightCm: '',
  options: [], variants: [newVariant()],
  developedBy: '', about: '', mainImageId: '', galleryImageIds: [], youtubeUrl: '', videoOrientation: 'HORIZONTAL', displayOrder: '', published: false, comingSoon: false, showPriceWhenComingSoon: false,
  storyTitle: DEFAULT_STORY_TITLE, storyBlocks: [],
});

// ---- banner section after "About this product" (like a marketplace's manufacturer section) ----

export const DEFAULT_STORY_TITLE = 'From the makers';
export const MAX_STORY_BLOCKS = 12;
let storySeed = 0;
export const newStoryBlock = (previous) => ({
  key: `story${Date.now().toString(36)}${(storySeed++).toString(36)}`, imageId: '', title: '', text: '',
  // Alternate sides like a magazine layout.
  layout: previous?.layout === 'IMAGE_LEFT' ? 'IMAGE_RIGHT' : 'IMAGE_LEFT', theme: previous?.theme || 'LIGHT',
});
export const updateStoryBlock = (form, key, patch) => ({ ...form, storyBlocks: form.storyBlocks.map(b => b.key === key ? { ...b, ...patch } : b) });
export function addStoryBlock(form) {
  if (form.storyBlocks.length >= MAX_STORY_BLOCKS) return form;
  return { ...form, storyBlocks: [...form.storyBlocks, newStoryBlock(form.storyBlocks.at(-1))] };
}
export const removeStoryBlock = (form, key) => ({ ...form, storyBlocks: form.storyBlocks.filter(b => b.key !== key) });
export function moveStoryBlock(form, key, offset) {
  const index = form.storyBlocks.findIndex(b => b.key === key);
  return { ...form, storyBlocks: moveItem(form.storyBlocks, index, offset) };
}

/** Options that take part in combinations (an option without values is still being typed). */
export const activeOptions = options => options.filter(o => o.name.trim() && o.values.length);

/**
 * Rebuilds the variant list as every combination of the option values. A row whose choices match a combination
 * keeps its id, price, cost and stock; a row created before an option was added matches any value of it, so
 * adding "Size" to an existing "Color" product keeps the saved colours. New rows copy price and cost from the first row.
 */
export function syncVariants(options, variants) {
  const active = activeOptions(options);
  let combos = [{}];
  for (const option of active) combos = combos.flatMap(c => option.values.map(value => ({ ...c, [option.key]: value })));
  const used = new Set();
  const template = variants[0] || newVariant();
  const matches = (variant, combo, exact) => active.every(o => {
    const chosen = variant.choices[o.key];
    return chosen == null || chosen === '' ? !exact : same(chosen, combo[o.key]);
  });
  return combos.map(combo => {
    let index = variants.findIndex((v, i) => !used.has(i) && matches(v, combo, true));
    if (index < 0) index = variants.findIndex((v, i) => !used.has(i) && matches(v, combo, false));
    if (index < 0) {
      // A new size of an existing colour shares that colour's photos.
      const photoKey = active[0]?.key;
      const sibling = photoKey && variants.find(v => same(v.choices[photoKey], combo[photoKey]) && v.imageIds?.length);
      return { ...newVariant(template), choices: combo, imageIds: sibling ? [...sibling.imageIds] : [] };
    }
    used.add(index);
    return { ...variants[index], choices: combo };
  });
}

export function addOption(form) {
  if (form.options.length >= MAX_OPTIONS) return form;
  return { ...form, options: [...form.options, { key: optionKey(), name: form.options.length ? '' : 'Color', values: [] }] };
}

export function removeOption(form, key) {
  const options = form.options.filter(o => o.key !== key);
  const variants = form.variants.map(v => { const choices = { ...v.choices }; delete choices[key]; return { ...v, choices }; });
  return { ...form, options, variants: syncVariants(options, variants) };
}

export const renameOption = (form, key, name) => {
  const options = form.options.map(o => o.key === key ? { ...o, name } : o);
  return { ...form, options, variants: syncVariants(options, form.variants) };
};

export function addValues(form, key, text) {
  const options = form.options.map(o => o.key === key ? { ...o, values: parseValues([...o.values, ...parseValues(text)].join(',')) } : o);
  return { ...form, options, variants: syncVariants(options, form.variants) };
}

export function removeValue(form, key, value) {
  const options = form.options.map(o => o.key === key ? { ...o, values: o.values.filter(v => v !== value) } : o);
  const variants = form.variants.filter(v => !same(v.choices[key], value));
  return { ...form, options, variants: syncVariants(options, variants.length ? variants : [newVariant(form.variants[0])]) };
}

/** Renaming a value (fixing "Blak") keeps the saved variants that use it. */
export function renameValue(form, key, oldValue, newValue) {
  const value = newValue.trim();
  const option = form.options.find(o => o.key === key);
  if (!value || !option || option.values.some(v => v !== oldValue && same(v, value))) return form;
  const options = form.options.map(o => o.key === key ? { ...o, values: o.values.map(v => v === oldValue ? value : v) } : o);
  const variants = form.variants.map(v => v.choices[key] === oldValue ? { ...v, choices: { ...v.choices, [key]: value } } : v);
  return { ...form, options, variants };
}

export const variantLabel = (options, variant) => activeOptions(options).map(o => variant.choices[o.key]).join(' / ') || 'Default';

export function updateVariant(form, index, patch) {
  return { ...form, variants: form.variants.map((v, i) => i === index ? { ...v, ...patch } : v) };
}

/** Selling price minus manufacturing cost, with the margin on the selling price. */
export function margin(price, cost) {
  const p = Number(price), c = Number(cost);
  if (!(p > 0) || cost === '' || cost == null || Number.isNaN(c)) return null;
  return { amount: p - c, percent: Math.round((p - c) / p * 1000) / 10 };
}

// Photos belong to a value of the first option (a colour): every size of Black shows Black's photos.
export const photoOption = form => activeOptions(form.options)[0] || null;

/** The first-option value a photo is shown for, or '' when it is a general photo. */
export function photoValue(form, uploadId) {
  const option = photoOption(form);
  if (!option) return '';
  const owner = form.variants.find(v => v.imageIds?.includes(uploadId));
  return owner ? owner.choices[option.key] || '' : '';
}

/** Shows a photo for one colour (all its variants), or for every colour when value is ''. */
export function assignPhoto(form, uploadId, value) {
  const option = photoOption(form);
  return {
    ...form,
    variants: form.variants.map(v => {
      const ids = (v.imageIds || []).filter(id => id !== uploadId);
      if (option && value && same(v.choices[option.key], value)) ids.push(uploadId);
      return { ...v, imageIds: ids };
    }),
  };
}

const text = value => value == null ? '' : String(value);

export function formFromRecord(record) {
  const options = (record.options || []).map((o, i) => ({ key: `opt${i}`, name: o.name, values: [...o.values] }));
  const anchor = record.variants?.find(v => v.productId === record.productId) || record.variants?.[0];
  return {
    name: record.name || '', categoryId: text(record.product?.categoryId), gstPercentage: text(record.product?.gstPercentage ?? '18'),
    hsnCode: record.product?.hsnCode || '', weightKg: text(record.product?.weightKg), widthCm: text(record.product?.widthCm), heightCm: text(record.product?.heightCm),
    options,
    variants: (record.variants || []).map(v => ({
      id: v.id ?? null, productId: v.productId ?? null,
      choices: Object.fromEntries(options.map((o, i) => [o.key, v.values?.[i] ?? ''])),
      price: text(v.price), maxPrice: text(v.maxPrice), manufacturingCost: text(v.manufacturingCost),
      stockQuantity: text(v.stockQuantity ?? 0), loadedStock: v.stockQuantity ?? 0, imageIds: v.imageIds || [], active: v.isActive !== false,
    })),
    defaultProductId: anchor?.productId ?? null,
    developedBy: record.developedBy || '', about: record.about || '', mainImageId: record.mainImageId || '', galleryImageIds: record.galleryImageIds || [],
    youtubeUrl: record.youtubeUrl || '', videoOrientation: record.videoOrientation || 'HORIZONTAL', displayOrder: record.displayOrder ?? '', published: Boolean(record.published),
    comingSoon: Boolean(record.comingSoon), showPriceWhenComingSoon: Boolean(record.showPriceWhenComingSoon),
    storyTitle: record.storyTitle || DEFAULT_STORY_TITLE,
    storyBlocks: (record.storyBlocks || []).map((b, i) => ({ key: `story${i}`, imageId: b.imageId || '', title: b.title || '', text: b.text || '', layout: b.layout || 'IMAGE_LEFT', theme: b.theme || 'LIGHT' })),
  };
}

const num = value => value === '' || value == null ? null : Number(value);

export function toPayload(form) {
  const active = activeOptions(form.options);
  return {
    name: form.name.trim(),
    categoryId: num(form.categoryId),
    gstPercentage: num(form.gstPercentage),
    hsnCode: form.hsnCode.trim(),
    weightKg: num(form.weightKg), widthCm: num(form.widthCm), heightCm: num(form.heightCm),
    optionNames: active.map(o => o.name.trim()),
    variants: form.variants.map(v => ({
      id: v.id, productId: v.id ? null : v.productId,
      values: active.map(o => v.choices[o.key] ?? ''),
      price: num(v.price), maxPrice: num(v.maxPrice), manufacturingCost: num(v.manufacturingCost),
      stockQuantity: num(v.stockQuantity), expectedStockQuantity: v.loadedStock,
      imageIds: v.imageIds || [], active: v.active !== false,
    })),
    developedBy: form.developedBy,
    about: form.about,
    mainImageId: form.mainImageId || null,
    galleryImageIds: form.galleryImageIds,
    youtubeUrl: form.youtubeUrl?.trim() || null,
    videoOrientation: form.videoOrientation,
    displayOrder: form.displayOrder === '' || form.displayOrder == null ? null : Number(form.displayOrder),
    published: Boolean(form.published),
    comingSoon: Boolean(form.comingSoon),
    showPriceWhenComingSoon: Boolean(form.showPriceWhenComingSoon),
    storyTitle: form.storyTitle?.trim() || DEFAULT_STORY_TITLE,
    storyBlocks: (form.storyBlocks || []).map(b => ({ imageId: b.imageId || null, title: b.title.trim() || null, text: b.text.trim() || null, layout: b.layout, theme: b.theme })),
  };
}

// ---- options and variants (store page) ----

const inStock = v => v.isActive !== false && Number(v.stockQuantity) > 0;

/**
 * Photos for the chosen variant, marketplace style: its own photos first, then the general photos.
 * Photos that belong to another colour are left out.
 */
export function variantGallery(data, selected) {
  const gallery = data?.gallery || [];
  const owned = new Set((data?.variants || []).flatMap(v => (v.images || []).map(img => img.uploadId)));
  const own = selected?.images || [];
  const ownIds = new Set(own.map(img => img.uploadId));
  return [...own, ...gallery.filter(img => !owned.has(img.uploadId) && !ownIds.has(img.uploadId))];
}

/** Swatch picture for a value: the photo of the variant that choosing it would show. */
export function swatchImage(variants, current, optionIndex, value) {
  const target = chooseValue(variants, current, optionIndex, value);
  if (target?.values?.[optionIndex] === value && target.images?.length) return target.images[0];
  return variants.find(v => v.values[optionIndex] === value && v.images?.length)?.images[0] || null;
}

/** The variant to show: the one in the URL, else the first in stock, else the first. */
export function pickVariant(variants, ...preferredProductIds) {
  if (!variants?.length) return null;
  for (const id of preferredProductIds) {
    const match = id != null && id !== '' && variants.find(v => String(v.productId) === String(id));
    if (match) return match;
  }
  return variants.find(inStock) || variants[0];
}

/** Choosing a value keeps the other choices when that combination exists; otherwise takes the closest variant with the value. */
export function chooseValue(variants, current, optionIndex, value) {
  const wanted = current.values.map((v, i) => i === optionIndex ? value : v);
  const withValue = variants.filter(v => v.values[optionIndex] === value);
  return withValue.find(v => v.values.every((x, i) => x === wanted[i]))
    || withValue.find(inStock) || withValue[0] || current;
}

/** "missing": no such combination with the other choices; "soldout": exists but out of stock. */
export function valueState(variants, current, optionIndex, value) {
  const match = variants.find(v => v.values[optionIndex] === value && v.values.every((x, i) => i === optionIndex || x === current.values[i]));
  if (!match) return 'missing';
  return inStock(match) ? 'available' : 'soldout';
}

export function moveItem(list, index, offset) {
  const target = index + offset;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
