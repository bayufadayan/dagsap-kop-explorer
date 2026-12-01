import assert from 'node:assert/strict';
import test from 'node:test';

import { findInsertionGaps } from '../src/features/explorer/transactionInsertion.service.js';

const row = (id, date, position, extra = {}) => ({
  id, report_id: 'report', asal_kop: 'Pusat', transaction_date: date,
  ledger_position: String(position), ledger_sequence: String(position), version: 1,
  record_type: 'transaction', report: { year: 2026, month: 4 }, ...extra,
});

test('only adjacent visible rows from complete history yield a gap', () => {
  const a = row('a', '2026-04-09', 1);
  const b = row('b', '2026-04-09', 3);
  assert.equal(findInsertionGaps([a, b], [a, b]).length, 1);
  assert.deepEqual(findInsertionGaps([a, b], [a, row('hidden', '2026-04-09', 2), b]), []);
  assert.deepEqual(findInsertionGaps([a, { ...b, asal_kop: 'Cabang' }], [a, b]), []);
});

test('legacy origin variants share a group; insertion after opening balance starts in report month', () => {
  const a = row('a', '2026-04-09', 1, { asal_kop: ' PUSAT ' });
  const b = row('b', '2026-04-11', 2);
  assert.deepEqual(findInsertionGaps([a, b], [a, b])[0], {
    above_id: 'a', below_id: 'b', above_version: 1, below_version: 1,
    default_date: '2026-04-09', min_date: '2026-04-09', max_date: '2026-04-11',
  });
  const opening = row('opening', '2026-03-31', 1, { record_type: 'opening_balance' });
  assert.deepEqual(findInsertionGaps([opening, b], [opening, b]), [{
    above_id: 'opening', below_id: 'b', above_version: 1, below_version: 1,
    default_date: '2026-04-01', min_date: '2026-04-01', max_date: '2026-04-11',
  }]);
});
