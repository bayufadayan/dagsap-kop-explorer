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
  const origin = analyzeResetConflicts('kop-origins', { ...data, transactions: [], transactionRevisions: [], savedViews: [], users: [{ origin_scope: ['Jakarta'] }], batches: [{ id: 'b', status: 'committed', asal_kop: 'Jakarta', filename: 'data.xlsx' }], revisions: [{ import_batch_id: 'b' }] }, { permissions: ['imports.history.view'] });
  assert(origin.some((item) => item.includes('cakupan')));
  assert(origin.some((item) => item.includes('data.xlsx')));
});

test('reset conflicts hide import filenames without history permission', () => {
  const data = { masters: [], revisions: [{ import_batch_id: 'b' }], batches: [{ id: 'b', status: 'committed', filename: 'rahasia.xlsx' }], transactions: [], pics: [], users: [] };
  assert(!analyzeResetConflicts('accounts', data, { permissions: [] }).join(' ').includes('rahasia.xlsx'));
  assert(analyzeResetConflicts('accounts', data, { permissions: ['imports.history.view'] }).join(' ').includes('rahasia.xlsx'));
});

test('reset detects references to names and aliases from master history', () => {
  const data = { masters: [{ id: 'a', name: 'Jakarta Pusat', aliases: [] }], revisions: [{ entity_id: 'a', before_data: { name: 'Jakarta', aliases: ['JKT'] }, after_data: { name: 'Jakarta Pusat' } }], batches: [], transactions: [{ depo_cabang: 'Jakarta' }], transactionRevisions: [{ before_data: { depo_cabang: 'JKT' } }], pics: [], users: [], savedViews: [] };
  const conflicts = analyzeResetConflicts('depo-cabang', data);
  assert(conflicts.some((value) => value.includes('transaksi')));
  assert(conflicts.some((value) => value.includes('riwayat transaksi')));
  const pic = analyzeResetConflicts('pic-mappings', { ...data, masters: [{ id: 'a', name: 'Budi Baru' }], revisions: [{ entity_id: 'a', before_data: { name: 'Budi' } }], transactions: [{ pic_name: 'Budi' }], transactionRevisions: [] });
  assert(pic.some((value) => value.includes('transaksi')));
});

test('expired review drafts do not block reset but recent and processing imports do', () => {
  const data = { masters: [], revisions: [], transactions: [], pics: [], users: [], batches: [{ status: 'review', updated_at: '2026-01-01T00:00:00Z' }] };
  const cutoff = new Date('2026-01-08T00:00:00Z');
  assert.equal(analyzeResetConflicts('accounts', data, { permissions: [] }, cutoff).length, 0);
  assert(analyzeResetConflicts('accounts', { ...data, batches: [{ status: 'review', updated_at: '2026-01-09T00:00:00Z' }] }, { permissions: [] }, cutoff).length);
  assert(analyzeResetConflicts('accounts', { ...data, batches: [{ status: 'processing', updated_at: '2026-01-01T00:00:00Z' }] }, { permissions: [] }, cutoff).length);
});
