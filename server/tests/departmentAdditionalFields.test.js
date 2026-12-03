import assert from 'node:assert/strict';
import test from 'node:test';

import { matchesMasterSnapshot, snapshotMaster } from '../src/features/masters/masters.helper.js';
import { validateMasterBody } from '../src/features/masters/masters.validation.js';

test('department accepts optional FINA fields with bounded strings', () => {
  const old = validateMasterBody('depo-cabang', 'create', { name: 'RPA' });
  assert.equal(old.name, 'RPA');
  const value = validateMasterBody('depo-cabang', 'create', { name: 'RPA', fina_department_code: '0010', fina_parent_department_code: '1', parent_department_name: 'Pusat' });
  assert.equal(value.fina_department_code, '0010');
  assert.throws(() => validateMasterBody('depo-cabang', 'create', { name: 'RPA', fina_department_code: 'x'.repeat(151) }));
});

test('department snapshot preserves extra information and matches legacy empty history', () => {
  const old = { id: '1', name: 'RPA', normalized_name: 'rpa', aliases: [], is_active: true, version: 1 };
  const current = snapshotMaster('depo-cabang', old);
  assert.equal(current.fina_department_code, null);
  assert.equal(matchesMasterSnapshot('depo_cabang', current, old), true);
  assert.equal(matchesMasterSnapshot('depo_cabang', { ...current, fina_department_code: '10' }, old), false);
});
