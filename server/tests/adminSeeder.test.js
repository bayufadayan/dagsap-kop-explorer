import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

import bcrypt from 'bcryptjs';

import { PERMISSIONS } from '../src/shared/permissions.js';

const require = createRequire(import.meta.url);
const seeder = require('../src/database/seeders/20261029041607-seed-admin.cjs');
const testPassword = 'test-only-admin-password';

function environment(t, values = {}) {
  const keys = [
    'ADMIN_BOOTSTRAP_USERNAME',
    'ADMIN_BOOTSTRAP_DISPLAY_NAME',
    'ADMIN_BOOTSTRAP_PASSWORD',
  ];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  for (const key of keys) delete process.env[key];
  process.env.ADMIN_BOOTSTRAP_PASSWORD = testPassword;
  Object.assign(process.env, values);
  t.after(() => {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });
}

function database({ users = [], missingPermission = false, failAudit = false } = {}) {
  const transaction = {};
  const state = { users: structuredClone(users), assignments: [], audits: [] };
  const check = (options) => assert.equal(options.transaction, transaction);
  const models = {
    users: {
      async findOne(options) {
        check(options);
        return state.users.find((user) => user.username === options.where.username);
      },
      async count(options) {
        check(options);
        return state.users.length;
      },
      async create(value, options) {
        check(options);
        state.users.push(value);
      },
    },
    permissions: {
      async findAll(options) {
        check(options);
        assert.deepEqual(
          options.where.code,
          PERMISSIONS.map(([code]) => code)
        );
        return PERMISSIONS.slice(0, missingPermission ? -1 : undefined).map(
          ([code], index) => ({ id: String(index), code })
        );
      },
    },
    user_permissions: {
      async bulkCreate(values, options) {
        check(options);
        state.assignments.push(...values);
      },
    },
    access_audit_logs: {
      async create(value, options) {
        check(options);
        if (failAudit) throw new Error('audit failed');
        state.audits.push(value);
      },
    },
  };
  return {
    state,
    sequelize: {
      define(name) {
        return { belongsTo() {}, hasOne() {}, ...models[name] };
      },
      async transaction(callback) {
        const before = structuredClone(state);
        try {
          return await callback(transaction);
        } catch (error) {
          Object.assign(state, before);
          throw error;
        }
      },
    },
  };
}

test('admin seeder creates a bcrypt account, complete permission mapping and atomic audit', async (t) => {
  environment(t);
  const db = database();
  assert.deepEqual(await seeder.up(db), { created: true });
  const [user] = db.state.users;
  assert.equal(user.username, 'admin');
  assert.equal(user.display_name, 'Administrator');
  assert.equal(user.is_active, true);
  assert.equal(await bcrypt.compare(testPassword, user.password_hash), true);
  assert.equal(bcrypt.getRounds(user.password_hash), 12);
  assert.equal(db.state.assignments.length, PERMISSIONS.length);
  assert(db.state.assignments.every((entry) => entry.user_id === user.id));
  const [audit] = db.state.audits;
  assert.equal(audit.target_user_id, user.id);
  assert.equal(audit.actor_label_snapshot, 'system/seeder');
  assert.deepEqual(
    audit.after_data,
    PERMISSIONS.map(([code]) => code)
  );
  assert(!JSON.stringify(audit).includes(testPassword));
  assert(!JSON.stringify(audit).includes(user.password_hash));
});

test('rerunning admin seeder preserves password, permissions and audit without credentials', async (t) => {
  environment(t);
  const original = {
    id: 'existing',
    username: 'admin',
    password_hash: 'unchanged',
    is_active: false,
  };
  const db = database({ users: [original] });
  delete process.env.ADMIN_BOOTSTRAP_PASSWORD;
  assert.deepEqual(await seeder.up(db), { created: false });
  assert.deepEqual(await seeder.up(db), { created: false });
  assert.deepEqual(db.state.users, [original]);
  assert.deepEqual(db.state.assignments, []);
  assert.deepEqual(db.state.audits, []);
});

test('admin seeder supports environment username and display name overrides', async (t) => {
  environment(t, {
    ADMIN_BOOTSTRAP_USERNAME: ' opsadmin ',
    ADMIN_BOOTSTRAP_DISPLAY_NAME: ' Pengelola ',
  });
  const db = database();
  await seeder.up(db);
  assert.equal(db.state.users[0].username, 'opsadmin');
  assert.equal(db.state.users[0].display_name, 'Pengelola');
});

test('admin seeder rejects missing or short passwords before writes', async (t) => {
  environment(t);
  for (const password of ['', 'short', '1234567']) {
    process.env.ADMIN_BOOTSTRAP_PASSWORD = password;
    const db = database();
    await assert.rejects(() => seeder.up(db), /minimal 8 karakter/);
    assert.deepEqual(db.state, { users: [], assignments: [], audits: [] });
  }
});

test('admin seeder accepts an eight-character password', async (t) => {
  environment(t, { ADMIN_BOOTSTRAP_PASSWORD: '12345678' });
  const db = database();
  assert.deepEqual(await seeder.up(db), { created: true });
  assert.equal(await bcrypt.compare('12345678', db.state.users[0].password_hash), true);
});

test('admin seeder refuses additional bootstrap users and incomplete permission catalogs', async (t) => {
  environment(t);
  const existing = database({ users: [{ id: 'other', username: 'other' }] });
  await assert.rejects(() => seeder.up(existing), /belum memiliki user/);
  assert.equal(existing.state.users.length, 1);
  const incomplete = database({ missingPermission: true });
  await assert.rejects(() => seeder.up(incomplete), /Katalog permission belum lengkap/);
  assert.deepEqual(incomplete.state, { users: [], assignments: [], audits: [] });
});

test('admin seeder rolls back user and permissions if audit fails and refuses destructive undo', async (t) => {
  environment(t);
  const db = database({ failAudit: true });
  await assert.rejects(() => seeder.up(db), /audit failed/);
  assert.deepEqual(db.state, { users: [], assignments: [], audits: [] });
  await assert.rejects(() => seeder.down(db), /tidak dapat di-undo otomatis/);
});
