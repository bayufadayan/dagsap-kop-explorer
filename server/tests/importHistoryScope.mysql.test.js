import 'dotenv/config';

import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';

import mysql from 'mysql2/promise';
import { DataTypes, Sequelize } from 'sequelize';

import { db } from '../src/config/database.js';
import { listImportHistory } from '../src/features/imports/imports.history.js';

test('upload history enforces origin scope in MySQL', {
  skip: process.env.RUN_IMPORT_HISTORY_MYSQL_TESTS !== '1', timeout: 120000,
}, async () => {
  const host = process.env.DATABASE_HOST || '127.0.0.1';
  assert.ok(['localhost', '127.0.0.1', '::1'].includes(host), 'Database uji harus lokal');
  const name = `kop_${randomBytes(8).toString('hex')}_history_test`;
  const options = { host, port: Number(process.env.DATABASE_PORT || 3306), user: process.env.DATABASE_USER, password: process.env.DATABASE_PASSWORD };
  const admin = await mysql.createConnection(options);
  const original = db.import_batches;
  let connection;
  let created = false;
  try {
    await admin.query(`CREATE DATABASE \`${name}\``);
    created = true;
    connection = new Sequelize(name, options.user, options.password, { host, port: options.port, dialect: 'mysql', logging: false });
    const batches = connection.define('import_batches', {
      id: { type: DataTypes.STRING, primaryKey: true },
      filename: DataTypes.STRING,
      asal_kop: DataTypes.STRING,
      actor_label_snapshot: DataTypes.STRING,
      status: DataTypes.STRING,
      created_at: DataTypes.DATE,
      validation_summary: DataTypes.JSON,
    }, { tableName: 'import_batches', timestamps: false });
    await batches.sync();
    await batches.bulkCreate(['Jember', 'Sentul'].map((origin) => ({
      id: origin, filename: `${origin}.xlsx`, asal_kop: origin,
      actor_label_snapshot: 'Admin', status: 'committed', created_at: new Date(),
      validation_summary: { report_year: 2026, report_month: 4 },
    })));
    db.import_batches = batches;
    const query = { page: 1, limit: 50, search: '', asal_kop: '', period: '', status: 'all' };
    const actor = { originScope: ['Jember'], scopeType: 'all', accessType: 'user' };
    assert.deepEqual((await listImportHistory(actor, query)).rows.map((row) => row.asal_kop), ['Jember']);
    assert.equal((await listImportHistory(actor, { ...query, asal_kop: 'Sentul' })).rows.length, 0);
    assert.equal((await listImportHistory({ ...actor, originScope: [] }, query)).rows.length, 0);
    assert.equal((await listImportHistory({ ...actor, originScope: null }, query)).rows.length, 2);
  } finally {
    db.import_batches = original;
    if (connection) await connection.close();
    if (created) await admin.query(`DROP DATABASE \`${name}\``);
    await admin.end();
  }
});
