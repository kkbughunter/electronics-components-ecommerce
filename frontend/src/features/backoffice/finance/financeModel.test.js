import test from 'node:test';
import assert from 'node:assert/strict';
import { entryPayload, openingPayload, financeMoney, todayInIndia } from './financeModel.js';

test('money displays unknown distinctly from zero and India dates cross UTC midnight', () => {
  assert.equal(financeMoney(null), 'Cost needed');
  assert.match(financeMoney(0), /0\.00/);
  assert.equal(todayInIndia(new Date('2026-01-01T20:00:00Z')), '2026-01-02');
});
test('entry payload preserves money precision and rejects excess decimals and missing references', () => {
  const form = { date: '2026-01-15', category: 'SHIPPING', amount: '65.50', reference: ' bill ', description: ' Courier ', orderId: '' };
  assert.equal(entryPayload(form).amount, '65.50');
  assert.equal(entryPayload(form).reference, 'bill');
  for (const amount of ['-1', '0', '1.001', 'NaN', '1e5']) assert.throws(() => entryPayload({ ...form, amount }));
  assert.throws(() => entryPayload({ ...form, reference: '' }));
});
test('opening batches must exactly match stock without rounding purchase costs', () => {
  const rows = [{ quantity: '6', unitCost: '225', reference: 'A' }, { quantity: '25', unitCost: '200.1234', reference: 'B' }];
  assert.equal(openingPayload(31, rows, 'Invoices').batches[1].unitCost, '200.1234');
  assert.throws(() => openingPayload(30, rows, 'Invoices'), /match/);
  assert.throws(() => openingPayload(31, rows, ''), /reason/i);
  assert.throws(() => openingPayload(31, [{ quantity: '31', unitCost: '200.12345', reference: 'A' }], 'Invoices'));
});
