import assert from 'node:assert/strict';
import test from 'node:test';

import { selectedValues, updateMultiFilter } from '../src/features/home/helper/multiSelectFilters.js';
import { serializePeriodFilters } from '../src/features/home/helper/originPeriod.js';

test('legacy single values and multiple values normalize consistently', () => {
  assert.deepEqual(selectedValues({ asal_kop: 'A' }, 'asal_kop'), ['A']);
  assert.deepEqual(updateMultiFilter({}, 'asal_kop', ['A', 'B']), { asal_kop: '', asal_kops: ['A', 'B'] });
  assert.deepEqual(updateMultiFilter({}, 'asal_kop', ['A']), { asal_kop: 'A', asal_kops: [] });
});

test('multiple filters serialize as JSON without confusing commas in names', () => {
  assert.deepEqual(serializePeriodFilters({ asal_kop: '', asal_kops: ['A,B', 'C'], account_ids: [] }), { asal_kops: '["A,B","C"]' });
});
