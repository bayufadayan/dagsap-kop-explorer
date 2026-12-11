import assert from 'node:assert/strict';
import test from 'node:test';

import { releaseKasbonSchema } from '../src/features/kasbon/kasbon.validation.js';

test('kasbon release accepts zero or actual spending greater than the advance', () => {
  for (const amount of ['0', '600000']) {
    const release = releaseKasbonSchema.parse({ amount, reference_no: 'GWBKK_MD2609001', realized_at: '2026-10-02', expected_version: 1, reason: 'Realisasi kasbon' });
    assert.equal(release.amount, amount);
  }
});

test('kasbon release requires a voucher and nonnegative numeric amount', () => {
  const base = { amount: '0', reference_no: 'V1', realized_at: '2026-10-02', expected_version: 1, reason: 'Realisasi kasbon' };
  for (const changes of [{ reference_no: '  ' }, { amount: '-1' }, { amount: 'NaN' }, { realized_at: '2026-02-30' }]) {
    assert.equal(releaseKasbonSchema.safeParse({ ...base, ...changes }).success, false);
  }
});
