import assert from 'node:assert/strict';
import test from 'node:test';

import { db, sequelize } from '../src/config/database.js';
import { matchesMasterSnapshot, snapshotMaster } from '../src/features/masters/masters.helper.js';
import { updateMaster } from '../src/features/masters/masters.service.js';
import { validateMasterBody } from '../src/features/masters/masters.validation.js';

test('account fields are optional, nullable, and length validated', () => {
  assert.deepEqual(validateMasterBody('accounts', 'create', { code: '123', name: 'Kas' }), { code: '123', name: 'Kas' });
  const value = validateMasterBody('accounts', 'create', { code: '123', name: 'Kas', type: 'Kas/Bank', dr_cr: 'Dr', notes: null });
  assert.equal(value.type, 'Kas/Bank');
  assert.equal(value.notes, null);
  assert.throws(() => validateMasterBody('accounts', 'create', { code: '123', name: 'Kas', type: 'x'.repeat(101) }));
  assert.throws(() => validateMasterBody('accounts', 'create', { code: '123', name: 'Kas', dr_cr: 'x'.repeat(21) }));
});

test('account audit snapshot captures additional fields', () => {
  const snapshot = snapshotMaster('accounts', { id: '1', code: '123', name: 'Kas', type: 'Kas/Bank', dr_cr: 'Dr', notes: 'Catatan', is_active: true, version: 1 });
  assert.equal(snapshot.type, 'Kas/Bank');
  assert.equal(snapshot.dr_cr, 'Dr');
  assert.equal(snapshot.notes, 'Catatan');
});

test('legacy import snapshots match only when new fields remain empty', () => {
  const old = { id: '1', code: '123', name: 'Kas', is_active: true, version: 1 };
  const current = { ...old, type: null, dr_cr: null, notes: null };
  assert.equal(matchesMasterSnapshot('account', current, old), true);
  assert.equal(matchesMasterSnapshot('account', { ...current, notes: 'Diubah' }, old), false);
  assert.equal(matchesMasterSnapshot('account', { ...current, name: 'Lain' }, old), false);
});

test('partial update keeps existing values and records changes', async (t) => {
  const record = { id: '1', code: '123', name: 'Kas', type: 'Kas/Bank', dr_cr: 'Dr', notes: 'Lama', is_active: true, version: 1,
    async update(payload) { Object.assign(this, payload); } };
  t.mock.method(sequelize, 'transaction', async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } }));
  t.mock.method(db.accounts, 'findByPk', async () => record);
  const audit = t.mock.method(db.master_revisions, 'create', async () => {});
  const actor = { originScope: null, scopeType: 'all', accessType: 'user', userId: 'user', actorLabel: 'Admin' };
  const result = await updateMaster('accounts', '1', actor, { expected_version: 1, notes: null });
  assert.equal(result.record.type, 'Kas/Bank');
  assert.equal(result.record.dr_cr, 'Dr');
  assert.equal(result.record.notes, null);
  assert.equal(audit.mock.calls[0].arguments[0].before_data.notes, 'Lama');
  assert.equal(audit.mock.calls[0].arguments[0].after_data.notes, null);
});
