import test from 'node:test';
import assert from 'node:assert/strict';
import { compactCount, developerNames, mediaItems, moveItem, toPayload, emptyForm } from './model.js';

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

test('reordering and payload conversion', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
  assert.deepEqual(moveItem(['a', 'b'], 0, -1), ['a', 'b']);
  const payload = toPayload({ ...emptyForm(), productId: '7', displayOrder: '', youtubeUrl: '  ' });
  assert.equal(payload.productId, 7);
  assert.equal(payload.displayOrder, null);
  assert.equal(payload.youtubeUrl, null);
});
