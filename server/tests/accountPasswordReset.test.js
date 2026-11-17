import assert from 'node:assert/strict';
import test from 'node:test';

import bcrypt from 'bcryptjs';

import { db, sequelize } from '../src/config/database.js';
import { permissionRoutes } from '../src/features/permissions/permissions.routes.js';

test('creating an inactive imported account keeps it inactive and records no password in audit', async (t) => {
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  let created;
  let audit;
  t.mock.method(sequelize, 'transaction', async (callback) => callback(transaction));
  t.mock.method(db.users, 'create', async (values) => {
    created = values;
    return values;
  });
  t.mock.method(db.user_permissions, 'findAll', async () => []);
  t.mock.method(db.permissions, 'findAll', async () => []);
  t.mock.method(db.access_audit_logs, 'create', async (values) => {
    audit = values;
  });
  const handler = permissionRoutes.stack.find(
    (layer) => layer.route?.path === '/users' && layer.route.methods.post
  ).route.stack[0].handle;
  const request = {
    body: {
      username: 'new',
      display_name: 'New',
      permissions: [],
      password: 'password123',
      is_active: false,
    },
    actor: {
      userId: '22222222-2222-4222-8222-222222222222',
      originScope: null,
      actorLabel: 'Admin',
      accessSessionId: 'session',
    },
  };
  const response = {
    locals: { requestId: 'request' },
    status() {
      return this;
    },
    json(body) {
      return body;
    },
  };
  await handler(request, response);
  assert.equal(created.is_active, false);
  assert.equal(audit.after_data.is_active, false);
  assert.equal(await bcrypt.compare('password123', created.password_hash), true);
  assert.ok(!JSON.stringify(audit).includes('password123'));
  assert.ok(!JSON.stringify(audit).includes(created.password_hash));
});

test('updating a password hashes it, revokes sessions and records an audit without secrets', async (t) => {
  const id = '11111111-1111-4111-8111-111111111111';
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };
  let updated;
  let revoked;
  let audit;
  const target = {
    id,
    username: 'account',
    display_name: 'Account',
    origin_scope: null,
    update: async (values, options) => {
      updated = values;
      assert.equal(options.transaction, transaction);
    },
  };
  t.mock.method(sequelize, 'transaction', async (callback) => callback(transaction));
  t.mock.method(db.users, 'findByPk', async () => target);
  t.mock.method(db.user_permissions, 'findAll', async () => []);
  t.mock.method(db.permissions, 'findAll', async () => []);
  t.mock.method(db.access_sessions, 'update', async (values, options) => {
    revoked = { values, options };
  });
  t.mock.method(db.access_audit_logs, 'create', async (values, options) => {
    audit = values;
    assert.equal(options.transaction, transaction);
  });
  const handler = permissionRoutes.stack.find(
    (layer) => layer.route?.path === '/users/:id' && layer.route.methods.put
  ).route.stack[0].handle;
  const request = {
    params: { id },
    body: {
      username: 'account',
      display_name: 'Account',
      permissions: [],
      password: 'new-password',
    },
    actor: {
      userId: '22222222-2222-4222-8222-222222222222',
      originScope: null,
      accessSessionId: 'session',
      actorLabel: 'Admin',
    },
  };
  const response = {
    locals: { requestId: 'request' },
    status() {
      return this;
    },
    json(body) {
      return body;
    },
  };
  await handler(request, response);
  assert.equal(await bcrypt.compare('new-password', updated.password_hash), true);
  assert.deepEqual(revoked.options.where, { user_id: id, revoked_at: null });
  assert.equal(revoked.options.transaction, transaction);
  assert.ok(revoked.values.revoked_at instanceof Date);
  assert.equal(audit.after_data.password_changed, true);
  assert.ok(!JSON.stringify(audit).includes('new-password'));
  assert.ok(!JSON.stringify(audit).includes(updated.password_hash));
});
