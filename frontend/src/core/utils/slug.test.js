import assert from 'node:assert/strict';
import test from 'node:test';
import { idFromSlug, ourProductPath, productPath, slugify, slugWithId } from './slug.js';

test('slugify keeps readable words only', () => {
  assert.equal(slugify('Orbi the Pre-Build Desk Buddy | Desk Companion'), 'orbi-the-pre-build-desk-buddy-desk-companion');
  assert.equal(slugify('1000uF 16V Capacitors - Radial, 105°C'), '1000uf-16v-capacitors-radial-105-c');
  assert.equal(slugify('Café & Crème'), 'cafe-and-creme');
  assert.equal(slugify('  ---  '), '');
  assert.equal(slugify(null), '');
});

test('long names are cut at a word boundary', () => {
  const slug = slugify('ESP32 30-Pin Development Board with USB Type-C Dual-Core WiFi + Bluetooth BLE Microcontroller Module for IoT projects');
  assert.ok(slug.length <= 80, slug);
  assert.ok(!slug.endsWith('-'));
  assert.ok('esp32-30-pin-development-board-with-usb-type-c-dual-core-wifi-bluetooth-ble-microcontroller-module'.startsWith(slug));
});

test('ids round-trip through the slug, including names that end in a number', () => {
  assert.equal(slugWithId('Raspberry Pi 4', 76), 'raspberry-pi-4-76');
  assert.equal(idFromSlug('raspberry-pi-4-76'), '76');
  assert.equal(idFromSlug('76'), '76');
  assert.equal(slugWithId('', 9), '9');
  assert.equal(idFromSlug('orbi'), null);
  assert.equal(idFromSlug(undefined), null);
});

test('paths', () => {
  assert.equal(productPath({ productId: 3, name: 'Flame Sensor Module' }), '/products/flame-sensor-module-3');
  const item = { productId: 106, product: { productId: 106, name: 'Orbi Desk Buddy' } };
  assert.equal(ourProductPath(item), '/our-products/orbi-desk-buddy-106');
  assert.equal(ourProductPath(item, 106), '/our-products/orbi-desk-buddy-106');
  assert.equal(ourProductPath(item, 107), '/our-products/orbi-desk-buddy-106?variant=107');
});
