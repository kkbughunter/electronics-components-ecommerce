import test from 'node:test';
import assert from 'node:assert/strict';
import { totals, saleBreakdown, filterBatches, groupBatches } from './reportModel.js';

test('sale breakdown keeps each distinct price and excludes unpaid or reversed quantities', () => {
  assert.equal(saleBreakdown([
    { recognition: 'PAID', quantity: 4, unitPrice: 385 },
    { recognition: 'PAID', quantity: 1, unitPrice: 365 },
    { recognition: 'UNPAID', quantity: 2, unitPrice: 365 },
    { recognition: 'REVERSED', quantity: 1, unitPrice: 385 },
  ]), '4 × ₹385 + 1 × ₹365');
});
test('unknown costs remain unknown in totals; empty totals are zero', () => {
  assert.equal(totals([{ profit: 280 }, { profit: null }], ['profit']).profit, null);
  assert.equal(totals([], ['profit']).profit, 0);
  assert.equal(totals([{ stockValue: 7440 }, { stockValue: 0 }], ['stockValue']).stockValue, 7440);
});
test('category and text filters keep all matching batches and category groups', () => {
  const rows = [{ item: 'ESP32', category: 'MCUs', vendorName: 'VR' }, { item: 'ESP32', category: 'MCUs', vendorName: 'AHS' }, { item: 'Cable', category: 'Wires', vendorName: 'VR' }];
  assert.equal(filterBatches(rows, 'esp', 'MCUs').length, 2);
  assert.equal(filterBatches(rows, 'ahs', '').length, 1);
  assert.equal(groupBatches(rows).length, 2);
});
