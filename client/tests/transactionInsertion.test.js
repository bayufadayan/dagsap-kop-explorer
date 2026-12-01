import assert from 'node:assert/strict';
import test from 'node:test';

import { allowsNativeTab, insertionPayload, insertionRowDefaults, isInsertionConflict } from '../src/features/explorer/helper/transactionInsertion.js';

test('insertion context and default row keep server gap and view', () => {
  const gap = { above_id: 'a', below_id: 'b', above_version: 2, below_version: 3, default_date: '2026-04-09', min_date: '2026-04-09', max_date: '2026-04-11' };
  const context = { gap, origin: 'KOP Pusat', view: { page: 2, sort_by: 'transaction_date', sort_order: 'asc' } };
  assert.deepEqual(insertionRowDefaults(context), { transaction_date: '2026-04-09', asal_kop: 'KOP Pusat' });
  assert.deepEqual(insertionPayload(context), { above_id: 'a', below_id: 'b', above_version: 2, below_version: 3, view: context.view });
  assert.deepEqual(insertionRowDefaults(null), {});
});

test('position conflicts invalidate the form while other errors remain retryable', () => {
  assert.equal(isInsertionConflict({ response: { data: { error: { code: 'INSERTION_POSITION_CHANGED' } } } }), true);
  assert.equal(isInsertionConflict({ response: { data: { error: { code: 'TRANSACTION_VERSION_CONFLICT' } } } }), false);
});

test('tab navigation stays native within row action buttons', () => {
  assert.equal(allowsNativeTab({ key: 'Tab', target: { tagName: 'BUTTON' } }), true);
  assert.equal(allowsNativeTab({ key: 'Enter', target: { tagName: 'BUTTON' } }), false);
  assert.equal(allowsNativeTab({ key: 'Tab', target: { tagName: 'DIV' } }), false);
});
