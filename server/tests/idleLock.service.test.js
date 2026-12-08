import assert from 'node:assert/strict';
import test from 'node:test';

import bcrypt from 'bcryptjs';

process.env.DATABASE_NAME ||= 'test';
process.env.DATABASE_USER ||= 'test';
process.env.DATABASE_PASSWORD ??= '';
const { db, sequelize } = await import('../src/config/database.js');
const { getLockStatus, recordActivity, unlockSession } = await import('../src/features/auth/idleLock.service.js');
const { refreshSession } = await import('../src/features/access/session.service.js');
const { authenticate } = await import('../src/middlewares/authenticate.js');

test('locked account rejects API, refresh and activity until its password is verified', async (t) => {
  const now = Date.now();
  const session = {
    id: 'session-id', access_type: 'user', user_id: 'user-id', revoked_at: null,
    created_at: new Date(now - 900000), last_activity_at: new Date(now - 606000),
    expires_at: new Date(now + 600000), refresh_expires_at: new Date(now + 3600000),
    async update(values) { Object.assign(this, values); },
  };
  const user = { id: 'user-id', is_active: true, display_name: 'Tester', password_hash: await bcrypt.hash('password benar', 4) };
  const auditEvents = [];
  const originals = [
    db.access_sessions.findOne,
    db.users.findByPk,
    db.user_permissions.findAll,
    db.permissions.findAll,
    db.access_audit_logs.findOne,
    db.access_audit_logs.create,
    sequelize.transaction,
  ];
  t.after(() => {
    [
      db.access_sessions.findOne,
      db.users.findByPk,
      db.user_permissions.findAll,
      db.permissions.findAll,
      db.access_audit_logs.findOne,
      db.access_audit_logs.create,
      sequelize.transaction,
    ] = originals;
  });
  db.access_sessions.findOne = async () => session;
  db.users.findByPk = async () => user;
  db.user_permissions.findAll = async () => [];
  db.permissions.findAll = async () => [];
  db.access_audit_logs.findOne = async () => auditEvents.at(-1) || null;
  db.access_audit_logs.create = async (event) => {
    auditEvents.push(event);
    return event;
  };
  sequelize.transaction = async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } });
  const req = { cookies: { kop_refresh: 'refresh', kop_access: 'access' } };
  const res = { cookie() {} };
  assert.equal((await getLockStatus(req)).locked, true);
  const authError = await new Promise((resolve) => authenticate(req, res, (error) => resolve(error)));
  assert.equal(authError.code, 'SESSION_LOCKED');
  await assert.rejects(() => refreshSession(req, res), { code: 'SESSION_LOCKED' });
  await assert.rejects(() => recordActivity(req), { code: 'SESSION_LOCKED' });
  await assert.rejects(() => unlockSession(req, res, 'password salah'), { code: 'INVALID_CREDENTIALS' });
  assert.equal((await getLockStatus(req)).locked, true);
  await unlockSession(req, res, 'password benar');
  assert.equal((await getLockStatus(req)).locked, false);
  await recordActivity(req);
  session.revoked_at = new Date();
  await assert.rejects(() => unlockSession(req, res, 'password benar'), { code: 'SESSION_EXPIRED' });
});
