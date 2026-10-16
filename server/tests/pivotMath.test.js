import assert from 'node:assert/strict';
import test from 'node:test';

import {
  centsDecimal,
  decimalCents,
  sumPivotCells,
} from '../src/features/explorer/explorer.pivotMath.js';

test('pivot totals preserve exact rupiah and credit/debit signs', () => {
  const cells = [
    {
      row_key: 'd1',
      column_key: 'I',
      count: 2,
      total_debit: '100.25',
      total_credit: '500.40',
    },
    {
      row_key: 'd1',
      column_key: 'II',
      count: 1,
      total_debit: '0.00',
      total_credit: '100.10',
    },
    {
      row_key: 'd2',
      column_key: 'I',
      count: 3,
      total_debit: '9007199254740993.25',
      total_credit: '0.00',
    },
  ];
  const totals = sumPivotCells(cells);
  assert.deepEqual(totals.row_totals.d1, {
    count: 3,
    total_debit: '100.25',
    total_credit: '600.50',
    net_movement: '-500.25',
  });
  assert.deepEqual(totals.column_totals.II, {
    count: 1,
    total_debit: '0.00',
    total_credit: '100.10',
    net_movement: '-100.10',
  });
  assert.deepEqual(totals.grand_total, {
    count: 6,
    total_debit: '9007199254741093.50',
    total_credit: '600.50',
    net_movement: '9007199254740493.00',
  });
});

test('pivot math handles negative and zero values without float rounding', () => {
  assert.equal(decimalCents('-0.01'), -1n);
  assert.equal(decimalCents('9007199254740993.25'), 900719925474099325n);
  assert.equal(centsDecimal(-100005n), '-1000.05');
  assert.equal(centsDecimal(0n), '0.00');
  assert.throws(() => decimalCents('10.001'));
});

test('pivot without any transactions has consistent empty totals', () => {
  assert.deepEqual(sumPivotCells([]), {
    row_totals: {},
    column_totals: {},
    grand_total: {
      count: 0,
      total_debit: '0.00',
      total_credit: '0.00',
      net_movement: '0.00',
    },
  });
});
