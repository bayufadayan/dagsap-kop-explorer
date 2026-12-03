import 'dotenv/config';

import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import mysql from 'mysql2/promise';
import { DataTypes } from 'sequelize';

test('COA import is atomic, audited, and rejects concurrent duplicates', { skip: process.env.RUN_COA_MYSQL_TESTS !== '1', timeout: 120000 }, async (t) => {
  const name = `kop_${randomBytes(8).toString('hex')}_coa_test`;
  const old = process.env.DATABASE_NAME;
  assert.notEqual(name, old);
  const admin = await mysql.createConnection({ host: process.env.DATABASE_HOST || '127.0.0.1', port: Number(process.env.DATABASE_PORT || 3306), user: process.env.DATABASE_USER, password: process.env.DATABASE_PASSWORD });
  let created = false;
  let connection;
  try {
    await admin.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    created = true;
    process.env.DATABASE_NAME = name;
    const { db, sequelize } = await import('../src/config/database.js');
    connection = sequelize;
    const require = createRequire(import.meta.url);
    const folder = new URL('../src/database/migrations/', import.meta.url);
    for (const file of (await readdir(folder)).filter((entry) => entry.endsWith('.cjs')).sort()) await require(fileURLToPath(new URL(file, folder))).up(connection.getQueryInterface(), DataTypes);
    const now = new Date();
    const user = await db.users.create({ id: randomUUID(), username: 'coa-test', display_name: 'Test', password_hash: 'test', created_at: now, updated_at: now });
    const session = await db.access_sessions.create({ id: randomUUID(), user_id: user.id, access_type: 'user', session_token_hash: 'a'.repeat(64), expires_at: now, created_at: now });
    const actor = { scopeType: 'all', originScope: null, accessSessionId: session.id, actorLabel: 'Test' };
    const { previewCoaImport, commitCoaImport } = await import('../src/features/masters/coaImport.service.js');
    const rows = [{ row_number: 2, code: '0001', name: 'Kas', type: 'Kas/Bank', dr_cr: 'Dr', notes: '' }, { row_number: 3, code: '0002', name: 'Bank' }];
    assert.equal((await previewCoaImport(actor, { rows })).issues.length, 0);
    assert.equal((await commitCoaImport(actor, { rows })).imported, 2);
    assert.equal(await db.master_revisions.count(), 2);
    assert.equal((await db.accounts.findOne({ where: { code: '0001' } })).type, 'Kas/Bank');
    const mixed = [{ row_number: 2, code: '0001', name: 'Ada' }, { row_number: 3, code: '0003', name: 'Baru' }];
    assert.equal((await previewCoaImport(actor, { rows: mixed })).issues[0].row_number, 2);
    await assert.rejects(commitCoaImport(actor, { rows: mixed }));
    assert.equal(await db.accounts.count(), 2);
    const realCreate = db.master_revisions.create.bind(db.master_revisions);
    let auditCalls = 0;
    const audit = t.mock.method(db.master_revisions, 'create', async (...args) => {
      auditCalls += 1;
      if (auditCalls === 2) throw new Error('audit failed');
      return realCreate(...args);
    });
    await assert.rejects(commitCoaImport(actor, { rows: [{ row_number: 2, code: '0010', name: 'A' }, { row_number: 3, code: '0011', name: 'B' }] }), /audit failed/);
    audit.mock.restore();
    assert.equal(await db.accounts.count(), 2);
    assert.equal(await db.master_revisions.count(), 2);
    const race = { rows: [{ row_number: 2, code: '0004', name: 'Concurrent' }] };
    const results = await Promise.allSettled([commitCoaImport(actor, race), commitCoaImport(actor, race)]);
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
    assert.equal(await db.accounts.count(), 3);
    assert.equal(await db.master_revisions.count(), 3);
    await assert.rejects(previewCoaImport({ ...actor, scopeType: 'report' }, { rows }));
  } finally {
    process.env.DATABASE_NAME = old;
    if (connection) await connection.close();
    if (created) await admin.query(`DROP DATABASE \`${name}\``);
    await admin.end();
  }
});
