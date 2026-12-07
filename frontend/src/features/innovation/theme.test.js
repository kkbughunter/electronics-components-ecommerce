import test from 'node:test';
import assert from 'node:assert/strict';
import { themeStyle } from './model.js';

test('each innovation uses its own valid theme and readable button text', () => {
  assert.equal(themeStyle('#ffffff')['--accent'], '#ffffff');
  assert.equal(themeStyle('#ffffff')['--accent-text'], '#000000');
  assert.equal(themeStyle('#777777')['--accent-text'], '#000000');
  assert.equal(themeStyle('#000000')['--accent-text'], '#ffffff');
  assert.notEqual(themeStyle('#ff0000')['--paper'], themeStyle('#0000ff')['--paper']);
});

test('old content and invalid colors retain the default theme', () => {
  assert.deepEqual(themeStyle(), themeStyle('#245e57'));
  assert.deepEqual(themeStyle('red; background:url(x)'), themeStyle('#245e57'));
});
