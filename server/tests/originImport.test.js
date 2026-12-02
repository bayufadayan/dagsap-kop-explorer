import assert from 'node:assert/strict';
import test from 'node:test';

import { Transaction } from 'sequelize';

import { db, sequelize } from '../src/config/database.js';
import { commitOriginImport, inspectOriginRows, previewOriginImport } from '../src/features/masters/originImport.service.js';

test('origin import reports file duplicates and names already in the master by source row', async () => {
  const rows = [
    { row_number: 2, name: 'GRAND WIJAYA' },
    { row_number: 3, name: 'grand wijaya' },
    { row_number: 4, name: 'OFFICE BANDUNG' },
  ];
  const result = await inspectOriginRows(rows, async (names) => {
    assert.deepEqual(names, ['grand wijaya', 'grand wijaya', 'office bandung']);
    return [{ normalized_name: 'office bandung' }];
  });

  assert.deepEqual(result.issues.map((issue) => issue.row_number), [2, 3, 4]);
  assert.match(result.issues[0].message, /duplikat/i);
  assert.match(result.issues[2].message, /sudah terdaftar/i);
});

test('origin import preserves accent-sensitive origin identities', async () => {
  const result = await inspectOriginRows(
    [{ row_number: 2, name: 'Cafe' }, { row_number: 3, name: 'Café' }],
    async () => []
  );

  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.rows.map((row) => row.normalized_name), ['cafe', 'café']);
});

test('origin import reports names longer than the master limit by row', async () => {
  const result = await inspectOriginRows(
    [{ row_number: 8, name: 'A'.repeat(151) }],
    async () => []
  );

  assert.equal(result.issues[0].row_number, 8);
  assert.equal(result.rows.length, 0);
});

test('origin import reports normalized names that exceed the database column limit', async () => {
  const result = await inspectOriginRows(
    [{ row_number: 9, name: `${'A'.repeat(149)}İ` }],
    async () => []
  );

  assert.equal(result.issues[0].row_number, 9);
  assert.match(result.issues[0].message, /normalisasi/i);
  assert.equal(result.rows.length, 0);
});

test('origin import preview rejects actors restricted to selected origins', async () => {
  await assert.rejects(
    previewOriginImport(
      { originScope: ['GRAND WIJAYA'], scopeType: 'all' },
      { rows: [{ row_number: 2, name: 'NEW OFFICE' }] }
    ),
    (error) => error.code === 'ORIGIN_SCOPE_MASTER_RESTRICTED'
  );
});

test('origin import writes each new master and its audit revision in one serializable transaction', async (t) => {
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  const created = [];
  const revisions = [];
  t.mock.method(sequelize, 'transaction', async (options, callback) => {
    assert.equal(options.isolationLevel, Transaction.ISOLATION_LEVELS.SERIALIZABLE);
    return callback(transaction);
  });
  t.mock.method(db.kop_origin_masters, 'findAll', async (options) => {
    assert.equal(options.transaction, transaction);
    return [];
  });
  t.mock.method(db.kop_origin_masters, 'create', async (values, options) => {
    assert.equal(options.transaction, transaction);
    created.push(values);
    return { ...values, get: () => values };
  });
  t.mock.method(db.master_revisions, 'create', async (values, options) => {
    assert.equal(options.transaction, transaction);
    revisions.push(values);
  });

  const result = await commitOriginImport(
    { originScope: null, scopeType: 'all', accessSessionId: 'session', actorLabel: 'Admin' },
    { rows: [{ row_number: 2, name: 'OFFICE BANDUNG' }, { row_number: 3, name: 'GRAND WIJAYA' }] }
  );

  assert.equal(result.imported, 2);
  assert.deepEqual(created.map((row) => row.name), ['GRAND WIJAYA', 'OFFICE BANDUNG']);
  assert.deepEqual(revisions.map((row) => row.entity_type), ['kop_origin', 'kop_origin']);
  assert.deepEqual(revisions.map((row) => row.action), ['create', 'create']);
  assert.deepEqual(revisions.map((row) => row.after_data.name), ['GRAND WIJAYA', 'OFFICE BANDUNG']);
});

test('origin import rechecks duplicates before writing any row', async (t) => {
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  t.mock.method(sequelize, 'transaction', async (_options, callback) => callback(transaction));
  t.mock.method(db.kop_origin_masters, 'findAll', async (options) => {
    assert.equal(options.transaction, transaction);
    return [{ normalized_name: 'new office' }];
  });
  const create = t.mock.method(db.kop_origin_masters, 'create', async () => {});

  await assert.rejects(
    commitOriginImport(
      { originScope: null, scopeType: 'all' },
      { rows: [{ row_number: 2, name: 'NEW OFFICE' }] }
    ),
    (error) => error.code === 'ORIGIN_IMPORT_INVALID'
  );
  assert.equal(create.mock.callCount(), 0);
});
