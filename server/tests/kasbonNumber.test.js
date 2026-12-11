import assert from 'node:assert/strict';
import test from 'node:test';

import { nextKasbonNumber } from '../src/features/kasbon/kasbonNumber.js';

test('uses the smallest available number in the report period', () => {
  assert.deepEqual(nextKasbonNumber(2026, 10, [1, 3]), { sequence: 2, number: '2610002' });
  assert.deepEqual(nextKasbonNumber(2027, 1, []), { sequence: 1, number: '2701001' });
});

test('rejects a period when all three-digit numbers are occupied', () => {
  assert.throws(() => nextKasbonNumber(2026, 10, Array.from({ length: 999 }, (_, index) => index + 1)));
});
