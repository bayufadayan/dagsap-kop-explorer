import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const migration = createRequire(import.meta.url)(
  '../src/database/migrations/20261111230000-opening-balance-per-file.cjs'
);

test('migration refuses an unknown existing opening key before removing its old index', async () => {
  const calls = [];
  const qi = {
    describeTable: async () => ({ active_opening_file_key: {} }),
    showIndex: async () => [{ name: 'uq_tx_active_opening_report_kop', unique: true }],
    removeIndex: async () => calls.push('removeIndex'),
    sequelize: { query: async () => [[], {}] },
  };
  await assert.rejects(() => migration.up(qi), /periksa|struktur/i);
  assert.deepEqual(calls, []);
});

test('migration installs both triggers and the new unique index before removing the old index', async () => {
  const calls = [];
  const qi = {
    describeTable: async () => ({}),
    showIndex: async () => [{ name: 'uq_tx_active_opening_report_kop', unique: true }],
    addIndex: async (_table, _columns, options) => calls.push(options.name),
    removeIndex: async (_table, name) => calls.push(`remove:${name}`),
    sequelize: { query: async (sql) => { calls.push(sql); return [[], {}]; } },
  };
  await migration.up(qi);
  assert.equal(calls.filter((sql) => sql.startsWith('CREATE TRIGGER')).length, 2);
  assert.ok(calls.findIndex((sql) => sql.startsWith('UPDATE transactions')) < calls.indexOf('uq_tx_active_opening_file'));
  assert.ok(calls.indexOf('uq_tx_active_opening_file') < calls.indexOf('remove:uq_tx_active_opening_report_kop'));
});

test('failed trigger creation does not remove the old unique index', async () => {
  const calls = [];
  const qi = {
    describeTable: async () => ({}),
    showIndex: async () => [{ name: 'uq_tx_active_opening_report_kop', unique: true }],
    removeIndex: async () => calls.push('removeIndex'),
    sequelize: { query: async (sql) => {
      if (sql.startsWith('CREATE TRIGGER')) throw new Error('no trigger permission');
      return [[], {}];
    } },
  };
  await assert.rejects(() => migration.up(qi), /no trigger permission/);
  assert.deepEqual(calls, []);
});
