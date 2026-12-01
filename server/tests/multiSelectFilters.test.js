import assert from 'node:assert/strict';
import test from 'node:test';

import { Op } from 'sequelize';

import { db } from '../src/config/database.js';
import { findRunningBalanceScopeGaps } from '../src/features/explorer/explorer.repository.js';
import { buildTransactionWhere } from '../src/features/explorer/explorer.service.js';
import { explorerFiltersSchema } from '../src/features/explorer/explorer.validation.js';
import { savedViewConfigSchema } from '../src/features/views/views.validation.js';

test('multiple origin values accept JSON including commas and reject malformed input', () => {
  assert.deepEqual(explorerFiltersSchema.parse({ asal_kops: '["A,B","C"]' }).asal_kops, ['A,B', 'C']);
  assert.equal(explorerFiltersSchema.safeParse({ asal_kops: '["A",3]' }).success, false);
  assert.equal(explorerFiltersSchema.parse({ asal_kop: 'A' }).asal_kop, 'A');
});

test('saved views accept multiple selections and retain legacy filters', () => {
  const filters = { year: '', month: '', period: '', department_id: '', account_id: '', date_from: '', date_to: '', record_type: '', q: '' };
  const config = { filters, sort_by: 'transaction_date', sort_order: 'asc', columns: ['description'], mode: 'table', show_advanced: false };
  assert.equal(savedViewConfigSchema.safeParse(config).success, true);
  assert.deepEqual(savedViewConfigSchema.parse({ ...config, filters: { ...filters, asal_kops: ['A', 'B'] } }).filters.asal_kops, ['A', 'B']);
});

test('scope gap detection excludes every selected origin for running balances', async (t) => {
  const query = t.mock.method(db.transactions, 'findAll', async () => []);
  await findRunningBalanceScopeGaps([{ report_id: 'r', asal_kop: 'A' }], ['A', 'B']);
  assert.deepEqual(query.mock.calls[0].arguments[0].where.asal_kop[Op.notIn], ['A', 'B']);
});

test('multi selection includes null and intersects the fixed share filter', async () => {
  const actor = { accessType: 'share', originScope: null, sharedView: { view_config: { filters: { asal_kop: 'A' } } } };
  const where = await buildTransactionWhere(actor, { asal_kops: ['A', '__belum_diisi__'], record_types: ['transaction', 'opening_balance'] });
  const conditions = where[Op.and];
  assert.deepEqual(conditions[3].asal_kop[Op.or], [{ [Op.in]: ['A'] }, { [Op.is]: null }]);
  assert.deepEqual(conditions[3].record_type[Op.in], ['transaction', 'opening_balance']);
  assert.equal(conditions[4].asal_kop, 'A');
});
