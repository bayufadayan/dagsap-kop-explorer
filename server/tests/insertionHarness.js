import 'dotenv/config';

import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { DataTypes } from 'sequelize';

const name = `kop_${randomBytes(8).toString('hex')}_browser_test`;
const admin = await mysql.createConnection({ host: process.env.DATABASE_HOST || '127.0.0.1', port: Number(process.env.DATABASE_PORT || 3306), user: process.env.DATABASE_USER, password: process.env.DATABASE_PASSWORD });
let sequelize;
let created = false;
const children = [];
let closing = false;
async function cleanup() {
  if (closing) return;
  closing = true;
  for (const child of children) child.kill();
  if (sequelize) await sequelize.close();
  if (created) await admin.query(`DROP DATABASE \`${name}\``);
  await admin.end();
}
try {
  await admin.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  created = true;
  process.env.DATABASE_NAME = name;
  const config = await import('../src/config/database.js');
  sequelize = config.sequelize;
  const { db } = config;
  const require = createRequire(import.meta.url);
  const directory = new URL('../src/database/migrations/', import.meta.url);
  for (const file of (await readdir(directory)).filter((item) => item.endsWith('.cjs')).sort())
    await require(fileURLToPath(new URL(file, directory))).up(sequelize.getQueryInterface(), DataTypes);
  const now = new Date();
  const user = await db.users.create({ id: randomUUID(), username: 'insertion-test', display_name: 'Akun Uji', password_hash: await bcrypt.hash('insertion-test-only', 10), created_at: now, updated_at: now });
  for (const code of ['explorer.view', 'transactions.create']) {
    const permission = await db.permissions.create({ id: randomUUID(), code, name: code, created_at: now });
    await db.user_permissions.create({ id: randomUUID(), user_id: user.id, permission_id: permission.id, created_at: now });
  }
  const report = await db.reports.create({ id: randomUUID(), year: 2026, month: 4, created_at: now, updated_at: now });
  const account = await db.accounts.create({ id: randomUUID(), code: '1000', name: 'Kas', is_active: true, created_at: now, updated_at: now });
  const division = await db.departments.create({ id: randomUUID(), name: 'Keuangan', normalized_name: 'keuangan', is_active: true, created_at: now, updated_at: now });
  await db.kop_origin_masters.create({ id: randomUUID(), name: 'Pusat', normalized_name: 'pusat', is_active: true, created_at: now, updated_at: now });
  for (const [index, description] of ['Saldo awal', 'Transaksi atas', 'Transaksi bawah'].entries()) {
    const fingerprint = randomBytes(32).toString('hex');
    await db.transactions.create({ id: randomUUID(), report_id: report.id, ledger_position: String(index + 1), transaction_date: index === 0 ? '2026-03-31' : '2026-04-09', asal_kop: 'Pusat', period: 'April', description,
      record_type: index === 0 ? 'opening_balance' : 'transaction', reported_balance: index === 0 ? '100.00' : null,
      account_id: account.id, account_code_snapshot: account.code, account_name_snapshot: account.name,
      department_id: division.id, department_name_snapshot: division.name, debit: '1.00', credit: '0.00',
      initial_fingerprint: fingerprint, current_fingerprint: fingerprint, revision_fingerprint: fingerprint, created_at: now, updated_at: now });
  }
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const server = spawn(process.execPath, ['src/server.js'], { cwd: fileURLToPath(new URL('../', import.meta.url)), env: { ...process.env, PORT: '3109' }, windowsHide: true, stdio: 'inherit' });
  children.push(server);
  const vite = spawn(process.execPath, [fileURLToPath(new URL('../../client/node_modules/vite/bin/vite.js', import.meta.url)), '--config', 'tests/insertion.vite.config.js', '--configLoader', 'runner'], { cwd: `${root}/client`, env: process.env, windowsHide: true, stdio: 'inherit' });
  children.push(vite);
  console.log(`Browser test: http://127.0.0.2:5179, user insertion-test, password insertion-test-only, database ${name}`);
  console.log('Type q and press Enter to stop servers and remove the test database.');
  process.stdin.resume();
  process.stdin.on('data', (chunk) => {
    if (chunk.toString().trim() === 'q') cleanup().then(() => process.exit(0));
  });
  process.on('SIGINT', () => cleanup().then(() => process.exit(0)));
  process.on('SIGTERM', () => cleanup().then(() => process.exit(0)));
  for (const child of children) child.on('exit', (code) => { if (!closing) cleanup().then(() => process.exit(code || 1)); });
} catch (error) {
  await cleanup();
  throw error;
}
