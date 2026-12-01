import 'dotenv/config';

import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import mysql from 'mysql2/promise';
import { DataTypes, Sequelize } from 'sequelize';

test('account migration preserves old rows and supports rollback in an isolated database', {
  skip: process.env.RUN_ACCOUNT_MYSQL_TESTS !== '1', timeout: 120000,
}, async () => {
  const name = `kop_${randomBytes(8).toString('hex')}_account_test`;
  assert.notEqual(name, process.env.DATABASE_NAME);
  const admin = await mysql.createConnection({ host: process.env.DATABASE_HOST || '127.0.0.1', port: Number(process.env.DATABASE_PORT || 3306), user: process.env.DATABASE_USER, password: process.env.DATABASE_PASSWORD });
  let created = false;
  let db;
  try {
    await admin.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    created = true;
    db = new Sequelize(name, process.env.DATABASE_USER, process.env.DATABASE_PASSWORD, { host: process.env.DATABASE_HOST || '127.0.0.1', port: Number(process.env.DATABASE_PORT || 3306), dialect: 'mysql', logging: false });
    const require = createRequire(import.meta.url);
    const original = require('../src/database/migrations/20261029034510-create-accounts.cjs');
    const migration = require('../src/database/migrations/20261201120000-add-account-additional-fields.cjs');
    await original.up(db.getQueryInterface(), DataTypes);
    const id = randomUUID();
    await db.query('INSERT INTO accounts (id, code, name, created_at, updated_at) VALUES (?, ?, ?, NOW(), NOW())', { replacements: [id, '123', 'Akun lama'] });
    await migration.up(db.getQueryInterface(), DataTypes);
    const [rows] = await db.query('SELECT code, name, type, dr_cr, notes FROM accounts WHERE id = ?', { replacements: [id] });
    assert.deepEqual(rows[0], { code: '123', name: 'Akun lama', type: null, dr_cr: null, notes: null });
    await migration.down(db.getQueryInterface());
    const [oldRows] = await db.query('SELECT code, name FROM accounts WHERE id = ?', { replacements: [id] });
    assert.deepEqual(oldRows[0], { code: '123', name: 'Akun lama' });
  } finally {
    if (db) await db.close();
    if (created) await admin.query(`DROP DATABASE \`${name}\``);
    await admin.end();
  }
});

test('account create and concurrent edits retain details and audit in MySQL', {
  skip: process.env.RUN_ACCOUNT_MYSQL_TESTS !== '1', timeout: 120000,
}, async () => {
  const name = `kop_${randomBytes(8).toString('hex')}_account_test`;
  const originalName = process.env.DATABASE_NAME;
  assert.notEqual(name, originalName);
  const admin = await mysql.createConnection({ host: process.env.DATABASE_HOST || '127.0.0.1', port: Number(process.env.DATABASE_PORT || 3306), user: process.env.DATABASE_USER, password: process.env.DATABASE_PASSWORD });
  let created = false;
  let connection;
  try {
    await admin.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    created = true;
    process.env.DATABASE_NAME = name;
    const config = await import('../src/config/database.js');
    connection = config.sequelize;
    const require = createRequire(import.meta.url);
    const folder = new URL('../src/database/migrations/', import.meta.url);
    for (const file of (await readdir(folder)).filter((item) => item.endsWith('.cjs')).sort()) {
      await require(fileURLToPath(new URL(file, folder))).up(connection.getQueryInterface(), DataTypes);
    }
    const now = new Date();
    const user = await config.db.users.create({ id: randomUUID(), username: 'account-test', display_name: 'Test', password_hash: 'test-only', created_at: now, updated_at: now });
    const session = await config.db.access_sessions.create({ id: randomUUID(), user_id: user.id, access_type: 'user', session_token_hash: 'a'.repeat(64), expires_at: now, created_at: now });
    const actor = { originScope: null, scopeType: 'all', accessSessionId: session.id, actorLabel: 'Test' };
    const { createMaster, updateMaster } = await import('../src/features/masters/masters.service.js');
    const record = await createMaster('accounts', actor, { code: '9000', name: 'Kas', type: 'Kas/Bank', dr_cr: 'Dr', notes: 'Awal' });
    const edits = await Promise.allSettled([
      updateMaster('accounts', record.id, actor, { expected_version: 1, notes: 'Baru' }),
      updateMaster('accounts', record.id, actor, { expected_version: 1, notes: 'Lain' }),
    ]);
    assert.equal(edits.filter((item) => item.status === 'fulfilled').length, 1);
    assert.equal(edits.filter((item) => item.status === 'rejected' && item.reason.code === 'MASTER_VERSION_CONFLICT').length, 1);
    const stored = await config.db.accounts.findByPk(record.id);
    assert.equal(stored.type, 'Kas/Bank');
    assert.equal(stored.dr_cr, 'Dr');
    const revisions = await config.db.master_revisions.findAll({ where: { entity_id: record.id }, order: [['version', 'ASC']] });
    assert.equal(revisions.length, 2);
    assert.equal(revisions[1].before_data.notes, 'Awal');
    assert.equal(revisions[1].after_data.notes, stored.notes);
  } finally {
    process.env.DATABASE_NAME = originalName;
    if (connection) await connection.close();
    if (created) await admin.query(`DROP DATABASE \`${name}\``);
    await admin.end();
  }
});
