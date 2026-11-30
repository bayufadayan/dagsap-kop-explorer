import { AppError } from '../../shared/AppError.js';
import { normalizeAccountCode, normalizeMasterName } from '../masters/masters.helper.js';

const ALLOWED_DECISIONS = new Set([
  'skip',
  'keep_database',
  'reject',
  'insert',
  'insert_as_new',
  'overwrite',
]);

export function masterApprovalKey(type, row) {
  if (type === 'account') return normalizeAccountCode(row.account_code);
  if (type === 'department') return normalizeMasterName(row.department_name);
  return `${normalizeMasterName(row.department_name)}::${normalizeMasterName(row.pic_name)}`;
}

export function collectImportMasterKeys(rows) {
  const keys = {
    accounts: new Set(),
    departments: new Set(),
    pics: new Set(),
    branches: new Set(),
  };
  for (const item of rows) {
    const row = item.normalized_data;
    if (!row) continue;
    if (row.depo_cabang) keys.branches.add(normalizeMasterName(row.depo_cabang));
    if (row.record_type === 'opening_balance') continue;
    if (row.account_code) keys.accounts.add(masterApprovalKey('account', row));
    if (row.department_name) keys.departments.add(masterApprovalKey('department', row));
    if (row.pic_name) keys.pics.add(masterApprovalKey('pic_mapping', row));
  }
  return keys;
}

export function defaultRowDecision(status) {
  if (status === 'new') return 'insert';
  if (['exact_duplicate', 'historical_match'].includes(status)) return 'skip';
  if (['period_candidate', 'amount_candidate'].includes(status)) return 'keep_database';
  return 'pending';
}

export function validateRowDecision(status, decision, match) {
  if (!ALLOWED_DECISIONS.has(decision))
    throw new AppError('Keputusan baris tidak dikenal', 422, 'INVALID_IMPORT_DECISION');
  if (status === 'invalid')
    throw new AppError(
      'Ada baris tidak valid. Perbaiki Excel dan validasi ulang.',
      422,
      'INVALID_IMPORT_ROW'
    );
  if (decision === 'overwrite') {
    if (
      !['period_candidate', 'amount_candidate'].includes(status) ||
      !match?.matched_transaction_id
    ) {
      throw new AppError(
        'Overwrite hanya boleh pada satu kandidat revisi yang jelas',
        409,
        'IMPORT_UNSAFE_OVERWRITE'
      );
    }
  } else if (decision === 'insert') {
    if (status !== 'new')
      throw new AppError(
        'Insert otomatis hanya untuk transaksi baru',
        409,
        'IMPORT_DECISION_CONFLICT'
      );
  } else if (decision === 'insert_as_new') {
    if (status === 'new')
      throw new AppError(
        'Gunakan insert untuk transaksi baru',
        409,
        'IMPORT_DECISION_CONFLICT'
      );
  } else if (
    decision === 'keep_database' &&
    !['period_candidate', 'amount_candidate'].includes(status)
  ) {
    throw new AppError(
      'Pertahankan database hanya untuk kandidat revisi',
      409,
      'IMPORT_DECISION_CONFLICT'
    );
  }
}
