import test from 'node:test';
import assert from 'node:assert/strict';
import { videoEmbed, safeReturnPath, selectedCartIds, emptyContent, newSection } from './model.js';
test('video links only embed approved providers and real video identifiers', () => {
  assert.equal(videoEmbed('https://youtu.be/dQw4w9WgXcQ'), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  assert.equal(videoEmbed('https://vimeo.com/12345'), 'https://player.vimeo.com/video/12345');
  for (const url of ['javascript:alert(1)', 'https://youtube.com.evil.org/watch?v=dQw4w9WgXcQ', 'https://youtube.com/watch?v=bad', 'http://vimeo.com/123']) assert.equal(videoEmbed(url), null);
});
test('login return accepts only local Innovation pages', () => {
  assert.equal(safeReturnPath('/innovation/gadget?quantity=2'), '/innovation/gadget?quantity=2');
  assert.equal(safeReturnPath('/our-products/42'), '/our-products/42');
  assert.equal(safeReturnPath('/our-products/orbi-desk-buddy-106?variant=107'), '/our-products/orbi-desk-buddy-106?variant=107');
  for (const path of ['//evil.org', '/superadmin', 'https://evil.org', '/innovation/../admin', '/innovation/%2e%2e/admin', '/our-products/42/../admin', '/our-products/abc', '/our-products/orbi-106?next=//evil.org', '/our-products/Orbi-106']) assert.equal(safeReturnPath(path), null);
});
test('buy now selects one product while keeping all cart items intact', () => {
  const ids = [1, 2, 3];
  assert.deepEqual(selectedCartIds(ids, [], '2'), [2]);
  assert.deepEqual(ids, [1, 2, 3]);
  assert.deepEqual(selectedCartIds(ids, [2], null), [1, 3]);
  assert.deepEqual(selectedCartIds(ids, [], '999'), []);
});
test('new content and blocks have independent mutable collections', () => {
  const a = emptyContent(), b = emptyContent(); a.sections.push(newSection('features'));
  assert.equal(b.sections.length, 0); assert.equal(a.schemaVersion, 1);
});
