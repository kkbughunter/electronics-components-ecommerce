import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addOption, addValues, chooseValue, compactCount, developerNames, emptyForm, formFromRecord, margin, mediaItems,
  assignPhoto, moveItem, parseValues, photoValue, pickVariant, removeOption, removeValue, renameOption, renameValue, savePercent,
  swatchImage, toPayload, updateVariant, valueState, variantGallery, addStoryBlock, moveStoryBlock, updateStoryBlock,
} from './model.js';

test('developed-by text splits into trimmed names', () => {
  assert.deepEqual(developerNames(' Asha, Ravi Kumar ,, '), ['Asha', 'Ravi Kumar']);
  assert.deepEqual(developerNames(null), []);
});

test('purchase counts read like an app store', () => {
  assert.equal(compactCount(0), '0');
  assert.equal(compactCount(999), '999');
  assert.equal(compactCount(1234), '1K+');
  assert.equal(compactCount(56000), '50K+');
  assert.equal(compactCount(250000), '2L+');
});

test('video leads the slider and keeps its orientation', () => {
  const items = mediaItems({ youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ', videoOrientation: 'VERTICAL', gallery: [{ uploadId: 'a' }, { uploadId: 'b' }] });
  assert.deepEqual(items.map(i => i.key), ['video', 'a', 'b']);
  assert.equal(items[0].orientation, 'vertical');
  assert.deepEqual(mediaItems({ youtubeUrl: 'javascript:alert(1)', gallery: [] }), []);
});

test('option values are trimmed and unique', () => {
  assert.deepEqual(parseValues(' Black, red ,, black, Yellow'), ['Black', 'red', 'Yellow']);
});

const colorForm = () => {
  let form = { ...emptyForm(), variants: [{ ...emptyForm().variants[0], price: '899', manufacturingCost: '400' }] };
  form = addOption(form);
  return addValues(form, form.options[0].key, 'Black, Red');
};

test('adding values builds one variant per colour, copying price and cost', () => {
  const form = colorForm();
  const key = form.options[0].key;
  assert.equal(form.options[0].name, 'Color');
  assert.deepEqual(form.variants.map(v => v.choices[key]), ['Black', 'Red']);
  assert.deepEqual(form.variants.map(v => v.price), ['899', '899']);
  assert.deepEqual(form.variants.map(v => v.manufacturingCost), ['400', '400']);
});

test('a second option multiplies the variants and keeps saved rows', () => {
  let form = colorForm();
  form = updateVariant(form, 1, { id: 7, price: '949' });
  form = addOption(form);
  form = renameOption(form, form.options[1].key, 'Size');
  form = addValues(form, form.options[1].key, 'S, L');
  assert.equal(form.variants.length, 4);
  const saved = form.variants.filter(v => v.id === 7);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].price, '949');
  assert.equal(saved[0].choices[form.options[1].key], 'S');

  form = removeOption(form, form.options[1].key);
  assert.equal(form.variants.length, 2);
  assert.equal(form.variants.find(v => v.id === 7).price, '949');
});

test('renaming a value keeps the variant; removing it drops the variant', () => {
  let form = updateVariant(colorForm(), 0, { id: 3 });
  const key = form.options[0].key;
  form = renameValue(form, key, 'Black', 'Matte Black');
  assert.equal(form.variants[0].id, 3);
  assert.equal(form.variants[0].choices[key], 'Matte Black');
  assert.equal(renameValue(form, key, 'Red', 'matte black'), form, 'duplicate names are refused');
  form = removeValue(form, key, 'Red');
  assert.deepEqual(form.variants.map(v => v.id), [3]);
});

test('payload sends option values in option order and the loaded stock', () => {
  const record = {
    id: 1, productId: 10, name: 'Lamp', published: false,
    product: { categoryId: 4, gstPercentage: 18, hsnCode: '9405', weightKg: 0.25 },
    options: [{ name: 'Color', values: ['Black', 'Red'] }],
    variants: [
      { id: 5, productId: 10, values: ['Black'], price: 899, maxPrice: 999, manufacturingCost: 400, stockQuantity: 5, isActive: true },
      { id: 6, productId: 11, values: ['Red'], price: 949, maxPrice: 949, manufacturingCost: 400, stockQuantity: 3, isActive: false },
    ],
  };
  const form = formFromRecord(record);
  assert.equal(form.defaultProductId, 10);
  const payload = toPayload(updateVariant(form, 0, { stockQuantity: '9' }));
  assert.deepEqual(payload.optionNames, ['Color']);
  assert.equal(payload.categoryId, 4);
  assert.deepEqual(payload.variants[0], { id: 5, productId: null, values: ['Black'], price: 899, maxPrice: 999, manufacturingCost: 400, stockQuantity: 9, expectedStockQuantity: 5, imageIds: [], active: true });
  assert.equal(payload.variants[1].active, false);
  assert.equal(toPayload({ ...form, displayOrder: '', youtubeUrl: '  ' }).youtubeUrl, null);
});

test('margin is price minus manufacturing cost', () => {
  assert.deepEqual(margin('1000', '400'), { amount: 600, percent: 60 });
  assert.equal(margin('', '400'), null);
  assert.equal(margin('1000', ''), null);
});

const storeVariants = [
  { productId: 1, values: ['Black', 'S'], stockQuantity: 0 },
  { productId: 2, values: ['Black', 'L'], stockQuantity: 4 },
  { productId: 3, values: ['Red', 'S'], stockQuantity: 2 },
];

test('store page picks the URL variant, else the first in stock', () => {
  assert.equal(pickVariant(storeVariants, '3').productId, 3);
  assert.equal(pickVariant(storeVariants, null, '99').productId, 2);
  assert.equal(pickVariant([], 1), null);
});

test('choosing a value keeps other choices when possible', () => {
  const blackL = storeVariants[1];
  assert.equal(chooseValue(storeVariants, blackL, 0, 'Red').productId, 3, 'Red L does not exist, so Red S');
  assert.equal(chooseValue(storeVariants, storeVariants[2], 0, 'Black').productId, 1, 'Black S exists, even out of stock');
  assert.equal(valueState(storeVariants, blackL, 0, 'Red'), 'missing');
  assert.equal(valueState(storeVariants, storeVariants[2], 0, 'Black'), 'soldout');
  assert.equal(valueState(storeVariants, blackL, 1, 'L'), 'available');
});

test('reordering', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
  assert.deepEqual(moveItem(['a', 'b'], 0, -1), ['a', 'b']);
});

test('a photo shown for a colour applies to every size of it, and new sizes inherit it', () => {
  let form = colorForm();
  const color = form.options[0].key;
  form = assignPhoto(form, 'red-front', 'Red');
  assert.equal(photoValue(form, 'red-front'), 'Red');
  form = addOption(form);
  form = renameOption(form, form.options[1].key, 'Size');
  form = addValues(form, form.options[1].key, 'S, L');
  const reds = form.variants.filter(v => v.choices[color] === 'Red');
  assert.equal(reds.length, 2);
  assert.ok(reds.every(v => v.imageIds.includes('red-front')));
  form = assignPhoto(form, 'red-front', '');
  assert.equal(photoValue(form, 'red-front'), '');
  assert.ok(form.variants.every(v => v.imageIds.length === 0));
});

test('store gallery shows the colour photos first and hides other colours', () => {
  const img = id => ({ uploadId: id });
  const data = {
    gallery: [img('general'), img('black-1'), img('red-1')],
    variants: [
      { productId: 1, values: ['Black'], images: [img('black-1')], stockQuantity: 2 },
      { productId: 2, values: ['Red'], images: [img('red-1'), img('red-2')], stockQuantity: 2 },
    ],
  };
  assert.deepEqual(variantGallery(data, data.variants[1]).map(i => i.uploadId), ['red-1', 'red-2', 'general']);
  assert.deepEqual(variantGallery(data, data.variants[0]).map(i => i.uploadId), ['black-1', 'general']);
  assert.equal(swatchImage(data.variants, data.variants[0], 0, 'Red').uploadId, 'red-1');
  assert.equal(savePercent(899, 1199), 25);
});

test('banner blocks alternate sides and are sent trimmed and in order', () => {
  let form = addStoryBlock(addStoryBlock(emptyForm()));
  assert.deepEqual(form.storyBlocks.map(b => b.layout), ['IMAGE_LEFT', 'IMAGE_RIGHT']);
  const [first, second] = form.storyBlocks;
  form = updateStoryBlock(form, first.key, { title: '  Warm light ', imageId: 'p1' });
  form = updateStoryBlock(form, second.key, { title: 'Built to last', layout: 'FULL', theme: 'DARK' });
  form = moveStoryBlock(form, second.key, -1);
  const payload = toPayload({ ...form, storyTitle: '  ' });
  assert.equal(payload.storyTitle, 'From the makers');
  assert.deepEqual(payload.storyBlocks, [
    { imageId: null, title: 'Built to last', text: null, layout: 'FULL', theme: 'DARK' },
    { imageId: 'p1', title: 'Warm light', text: null, layout: 'IMAGE_LEFT', theme: 'LIGHT' },
  ]);
});

test('coming-soon flags are saved and read back with the page', () => {
  const form = { ...emptyForm(), name: 'Lamp', comingSoon: true, showPriceWhenComingSoon: true };
  const payload = toPayload(form);
  assert.equal(payload.comingSoon, true);
  assert.equal(payload.showPriceWhenComingSoon, true);
  const back = formFromRecord({ ...payload, options: [], variants: [], gallery: [] });
  assert.equal(back.comingSoon, true);
  assert.equal(back.showPriceWhenComingSoon, true);
  assert.equal(toPayload(emptyForm()).comingSoon, false);
});
