import assert from 'node:assert/strict';
import test from 'node:test';

import { Op } from 'sequelize';

import { db } from '../src/config/database.js';
import { buildTransactionWhere } from '../src/features/explorer/explorer.service.js';
import {
  chartQuerySchema,
  explorerFiltersSchema,
  exportQuerySchema,
  pivotDetailsQuerySchema,
  pivotQuerySchema,
  transactionsQuerySchema,
} from '../src/features/explorer/explorer.validation.js';
import { intersectReportMonths } from '../src/features/explorer/reportMonths.js';

test('multi-month query validates and normalizes calendar months', () => {
  assert.deepEqual(explorerFiltersSchema.parse({ months: '3,1,3' }).months, [1, 3]);
  for (const months of ['', '0', '13', '1,,3', '1.5', 'foo']) {
    assert.equal(explorerFiltersSchema.safeParse({ months }).success, false);
  }
  assert.equal(explorerFiltersSchema.safeParse({ month: '1', months: '1,3' }).success, false);
  assert.equal(explorerFiltersSchema.parse({ month: '1' }).month, 1);
});

test('requested months never widen fixed share scope', () => {
  assert.deepEqual(intersectReportMonths({ months: [1, 3] }, { months: [3, 4] }), [3]);
  assert.deepEqual(intersectReportMonths({ months: [1, 3] }, { month: '4' }), []);
  assert.deepEqual(intersectReportMonths({}, { month: '4' }), [4]);
  assert.equal(intersectReportMonths({}, {}), null);
});

test('report selection uses nonconsecutive months and intersects shared view', async (t) => {
  const query = t.mock.method(db.reports, 'findAll', async () => [{ id: 'march' }]);
  const actor = { accessType: 'share', originScope: null, sharedView: { view_config: { filters: { months: [3, 4] } } } };
  await buildTransactionWhere(actor, { months: [1, 3] });
  assert.deepEqual(query.mock.calls[0].arguments[0].where.month[Op.in], [3]);
});

test('table, chart, pivot, detail, position and export accept the same month selection', () => {
  for (const schema of [explorerFiltersSchema, transactionsQuerySchema, chartQuerySchema, pivotQuerySchema, exportQuerySchema]) {
    assert.deepEqual(schema.parse({ months: '1,3' }).months, [1, 3]);
  }
  assert.deepEqual(pivotDetailsQuerySchema.parse({ months: '1,3', row_dimension: 'date', row_key: '2026-01-01', column_dimension: 'none' }).months, [1, 3]);
});
