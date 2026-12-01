import assert from 'node:assert/strict';
import test from 'node:test';

import { analyzeResetConflicts, assertMasterResetAccess } from '../src/features/masters/masterReset.service.js';

test('reset requires a separate permission for the selected master and full scope', () => {
  const actor = { accessType: 'user', scopeType: 'all', originScope: null, permissions: ['masters.reset.accounts'] };
  assert.doesNotThrow(() => assertMasterResetAccess(actor, 'accounts'));
  assert.throws(() => assertMasterResetAccess(actor, 'departments'));
  assert.throws(() => assertMasterResetAccess({ ...actor, originScope: ['A'] }, 'accounts'));
});

test('reset detects trashed transaction references, PIC and rollback history', () => {
  const data = { masters: [{ id: 'a', name: 'A' }], revisions: [{ import_batch_id: 'b' }], batches: [{ id: 'b', status: 'committed' }], transactions: [{ account_id: 'a', deleted_at: '2026-01-01' }], pics: [], users: [] };
  const conflicts = analyzeResetConflicts('accounts', data);
  assert(conflicts.some((value) => value.includes('transaksi')));
  assert(conflicts.some((value) => value.includes('rollback')));
  const division = analyzeResetConflicts('departments', { ...data, transactions: [], revisions: [], pics: [{ department_id: 'a' }] });
  assert(division.some((value) => value.includes('PIC')));
});

test('reset detects aliases, old transaction snapshots, views, origin scope and batch identity', () => {
  const data = { masters: [{ id: 'a', name: 'Jakarta', aliases: ['JKT'] }], revisions: [], batches: [], transactions: [{ depo_cabang: 'jkt' }], transactionRevisions: [{ before_data: { depo_cabang: 'JKT' } }], pics: [], users: [], savedViews: [{ view_config: { filters: { depo_cabang: 'Jakarta' } } }] };
  const result = analyzeResetConflicts('depo-cabang', data);
  assert(result.some((item) => item.includes('transaksi')));
  assert(result.some((item) => item.includes('riwayat transaksi')));
  assert(result.some((item) => item.includes('Saved View')));
  const origin = analyzeResetConflicts('kop-origins', { ...data, transactions: [], transactionRevisions: [], savedViews: [], users: [{ origin_scope: ['Jakarta'] }], batches: [{ id: 'b', status: 'committed', asal_kop: 'Jakarta', filename: 'data.xlsx' }], revisions: [{ import_batch_id: 'b' }] });
  assert(origin.some((item) => item.includes('cakupan')));
  assert(origin.some((item) => item.includes('data.xlsx')));
});
