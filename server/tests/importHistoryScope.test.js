import assert from 'node:assert/strict';
import test from 'node:test';

import { Op } from 'sequelize';

import { db, sequelize } from '../src/config/database.js';
import { listImportHistory } from '../src/features/imports/imports.history.js';
import { ADMIN_ONLY, PERMISSIONS } from '../src/shared/permissions.js';

test('upload history keeps origin scope even when the scope uses symbol keys', async () => {
  const original = db.import_batches.findAndCountAll;
  let query;
  db.import_batches.findAndCountAll = async (options) => {
    query = options;
    return { rows: [], count: 0 };
  };
  try {
    await listImportHistory(
      { originScope: ['Jember'], scopeType: 'all', accessType: 'user' },
      { page: 1, limit: 50, search: '', asal_kop: '', period: '', status: 'all' }
    );
    assert.ok(query.where[Op.and]?.some((condition) => condition[Op.and]));
    const sql = sequelize.dialect.queryGenerator.selectQuery('import_batches', { where: query.where }, db.import_batches);
    assert.match(sql, /jember/i);
  } finally {
    db.import_batches.findAndCountAll = original;
  }
});

test('upload history has a separate login-only permission', () => {
  assert.ok(PERMISSIONS.some(([code]) => code === 'imports.upload_history.view'));
  assert.ok(ADMIN_ONLY.has('imports.upload_history.view'));
});
