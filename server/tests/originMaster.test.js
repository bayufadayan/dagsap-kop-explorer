import assert from 'node:assert/strict';
import test from 'node:test';

import { DataTypes, Op } from 'sequelize';

import { db, sequelize } from '../src/config/database.js';
import migration from '../src/database/migrations/20261113120000-create-kop_origin_masters.cjs';
import {
  createMaster,
  listMasters,
  updateMaster,
} from '../src/features/masters/masters.service.js';
import { resolveActiveOrigin } from '../src/features/masters/originMaster.service.js';

const actor = { originScope: null, scopeType: 'all', permissions: ['masters.manage'] };

test('migration backfills text identities without rewriting transactions or user access', async () => {
  let inserted;
  const commands = [];
  const qi = {
    createTable: async () => {},
    addIndex: async () => {},
    bulkInsert: async (name, rows) => {
      assert.equal(name, 'kop_origin_masters');
      inserted = rows;
    },
    sequelize: {
      query: async (sql) => {
        commands.push(sql);
        if (sql.startsWith('SELECT DISTINCT'))
          return [
            [{ asal_kop: 'Sentul' }, { asal_kop: ' sentul ' }, { asal_kop: 'Unit  A' }],
          ];
        if (sql.startsWith('SELECT origin_scope'))
          return [[{ origin_scope: '["SENTUL","Unit A","Belum ada transaksi"]' }]];
        return [[]];
      },
    },
  };
  await migration.up(qi, DataTypes);
  assert.deepEqual(
    inserted.map((r) => r.normalized_name),
    ['sentul', 'unit  a', 'unit a', 'belum ada transaksi']
  );
  assert.ok(commands.every((sql) => !/^(UPDATE|DELETE|INSERT)/i.test(sql)));
});

test('active origin lookup respects existing case-insensitive access identity', async (t) => {
  t.mock.method(db.kop_origin_masters, 'findOne', async ({ where }) => {
    assert.equal(where.normalized_name, 'sentul');
    return { name: 'Sentul', is_active: true };
  });
  assert.equal(
    await resolveActiveOrigin({ ...actor, originScope: [' sentul '] }, ' SENTUL '),
    'Sentul'
  );
  await assert.rejects(
    resolveActiveOrigin({ ...actor, originScope: ['Lain'] }, 'Sentul'),
    (error) => error.code === 'ORIGIN_OUT_OF_SCOPE'
  );
  assert.equal(db.kop_origin_masters.findOne.mock.callCount(), 1);
});

test('unknown and inactive origins cannot be chosen for new writes', async (t) => {
  t.mock.method(db.kop_origin_masters, 'findOne', async () => null);
  await assert.rejects(
    resolveActiveOrigin(actor, 'Baru'),
    (error) => error.code === 'ORIGIN_MASTER_REQUIRED'
  );
  t.mock.method(db.kop_origin_masters, 'findOne', async () => ({
    name: 'Sentul',
    is_active: false,
  }));
  await assert.rejects(
    resolveActiveOrigin(actor, 'Sentul'),
    (error) => error.code === 'ORIGIN_MASTER_REQUIRED'
  );
});

test('master list only exposes origins within the actor scope', async (t) => {
  t.mock.method(db.kop_origin_masters, 'findAndCountAll', async ({ where }) => {
    assert.deepEqual(where.normalized_name[Op.in], ['sentul']);
    assert.equal(where.is_active, true);
    return { rows: [], count: 0 };
  });
  await listMasters(
    'kop-origins',
    { ...actor, originScope: ['Sentul'] },
    { include_inactive: 'false', q: '', limit: 20, page: 1 }
  );
});

test('origin search normalizes case without widening the actor scope', async (t) => {
  t.mock.method(db.kop_origin_masters, 'findAndCountAll', async ({ where }) => {
    assert.deepEqual(where.normalized_name[Op.in], ['sentul']);
    assert.equal(where[Op.or][0].normalized_name[Op.like], '%sentul%');
    return { rows: [], count: 0 };
  });
  for (const q of ['SENTUL', 'Sentul', 'sentul']) {
    await listMasters(
      'kop-origins',
      { ...actor, originScope: ['Sentul'] },
      { include_inactive: 'false', q, limit: 20, page: 1 }
    );
  }
});

test('scoped managers cannot create global origin identities', async () => {
  await assert.rejects(
    createMaster('kop-origins', { ...actor, originScope: ['Sentul'] }, { name: 'Baru' }),
    (error) => error.code === 'ORIGIN_SCOPE_MASTER_RESTRICTED'
  );
});

test('origin name is immutable while deactivation retains the old identity and audit', async (t) => {
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  const record = {
    id: 'origin',
    name: 'Sentul',
    normalized_name: 'sentul',
    is_active: true,
    version: 1,
    update: async (changes) => Object.assign(record, changes),
  };
  t.mock.method(sequelize, 'transaction', async (callback) => callback(transaction));
  t.mock.method(db.kop_origin_masters, 'findByPk', async () => record);
  const audit = t.mock.method(db.master_revisions, 'create', async (payload) => {
    assert.equal(payload.entity_type, 'kop_origin');
    assert.equal(payload.action, 'deactivate');
  });
  await assert.rejects(
    updateMaster('kop-origins', 'origin', actor, { expected_version: 1, name: 'Lain' }),
    (error) => error.code === 'ORIGIN_NAME_IMMUTABLE'
  );
  await updateMaster('kop-origins', 'origin', actor, {
    expected_version: 1,
    is_active: false,
    reason: 'Unit tutup',
  });
  assert.equal(record.name, 'Sentul');
  assert.equal(record.is_active, false);
  assert.equal(audit.mock.callCount(), 1);
});
