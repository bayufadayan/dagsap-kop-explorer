import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { adoptMigrationHistory } from '../src/scripts/adoptMigrationHistory.js';

const mapping = JSON.parse(
  await readFile(new URL('../src/database/legacy-migrations.json', import.meta.url), 'utf8')
);
const oldNames = Object.keys(mapping);
const newNames = Object.values(mapping);
const tableName = (name) => name.replace(/^\d{2}-create-/, '').replace(/\.js$/, '');

function database(names, tables = oldNames.map(tableName), failAt = 0) {
  const state = { names: [...names], updates: 0 };
  const transaction = {};
  return {
    state,
    getQueryInterface: () => ({ showAllTables: async () => ['SequelizeMeta', ...tables] }),
    async transaction(callback) {
      const before = [...state.names];
      try {
        return await callback(transaction);
      } catch (error) {
        state.names = before;
        throw error;
      }
    },
    async query(sql, options) {
      assert.equal(options.transaction, transaction);
      if (sql === 'SELECT `name` FROM `SequelizeMeta` FOR UPDATE') {
        return [state.names.map((name) => ({ name }))];
      }
      assert.equal(sql, 'UPDATE `SequelizeMeta` SET `name` = ? WHERE `name` = ?');
      state.updates++;
      if (state.updates === failAt) throw new Error('update failed');
      const [next, previous] = options.replacements;
      state.names[state.names.indexOf(previous)] = next;
      return [];
    },
  };
}

test('history adoption renames only metadata and is idempotent', async () => {
  const db = database(oldNames);
  assert.equal(await adoptMigrationHistory(db), 17);
  assert.deepEqual(db.state.names, newNames);
  assert.equal(await adoptMigrationHistory(db), 0);
  assert.equal(db.state.updates, 17);
});

test('history adoption supports a partially migrated legacy database', async () => {
  const db = database(oldNames.slice(0, 3), oldNames.slice(0, 3).map(tableName));
  assert.equal(await adoptMigrationHistory(db), 3);
  assert.deepEqual(db.state.names, newNames.slice(0, 3));
});

test('history adoption refuses conflicts, gaps, unknown names and unrecorded tables before writes', async () => {
  const cases = [
    database([...oldNames, newNames[0]]),
    database([oldNames[0], oldNames[2]], [tableName(oldNames[0]), tableName(oldNames[2])]),
    database([...oldNames, '99-create-unknown.js']),
    database(oldNames.slice(0, 3)),
    database(oldNames, []),
  ];
  for (const db of cases) {
    await assert.rejects(() => adoptMigrationHistory(db));
    assert.equal(db.state.updates, 0);
  }
});

test('history adoption rolls back all name updates if any update fails', async () => {
  const db = database(oldNames, oldNames.map(tableName), 2);
  await assert.rejects(() => adoptMigrationHistory(db), /update failed/);
  assert.deepEqual(db.state.names, oldNames);
});

test('history adoption refuses a database without migration metadata', async () => {
  const db = database([], []);
  db.getQueryInterface = () => ({ showAllTables: async () => [] });
  await assert.rejects(() => adoptMigrationHistory(db), /SequelizeMeta tidak ada/);
  assert.equal(db.state.updates, 0);
});
