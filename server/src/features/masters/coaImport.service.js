import { randomUUID } from 'node:crypto';

import { Op, UniqueConstraintError } from 'sequelize';
import { z } from 'zod';

import { db, sequelize } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import { cleanMasterName, normalizeAccountCode, snapshotMaster } from './masters.helper.js';
import { validateMasterBody } from './masters.validation.js';

export const coaImportSchema = z.object({
  rows: z.array(z.object({
    row_number: z.number().int().min(2).max(1000000),
    code: z.string().max(1000), name: z.string().max(1000),
    type: z.string().max(1000).optional(), dr_cr: z.string().max(1000).optional(),
    notes: z.string().max(65535).optional(),
  }).strict()).min(1).max(1000),
}).strict();

function authorizeImport(actor) {
  if (actor.scopeType === 'report') throw new AppError('Import COA memerlukan akses seluruh laporan', 403, 'FORBIDDEN');
}

export async function inspectCoaRows(input, findExisting) {
  const issues = [];
  const rows = input.map(({ row_number, ...fields }) => {
    try {
      const value = validateMasterBody('accounts', 'create', { ...fields, code: normalizeAccountCode(fields.code), name: cleanMasterName(fields.name) });
      return { row_number, ...value, code: normalizeAccountCode(value.code), name: cleanMasterName(value.name) };
    } catch (error) {
      issues.push({ row_number, code: fields.code, message: error.issues?.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ') || 'Data tidak valid' });
      return null;
    }
  }).filter(Boolean);
  for (const [index, row] of rows.entries()) {
    if (rows.some((other, otherIndex) => index !== otherIndex && other.code.localeCompare(row.code, 'id', { sensitivity: 'base' }) === 0))
      issues.push({ row_number: row.row_number, code: row.code, message: 'Nomor akun duplikat dalam file' });
  }
  const existing = rows.length ? await findExisting(rows.map((row) => row.code)) : [];
  for (const row of rows) {
    if (existing.some((item) => item.code.localeCompare(row.code, 'id', { sensitivity: 'base' }) === 0))
      issues.push({ row_number: row.row_number, code: row.code, message: 'Nomor akun sudah ada' });
  }
  issues.sort((a, b) => a.row_number - b.row_number);
  return { rows, issues };
}

function existingAccounts(codes, transaction) {
  return db.accounts.findAll({ where: { code: { [Op.in]: codes } }, attributes: ['code'], transaction });
}

export async function previewCoaImport(actor, input) {
  authorizeImport(actor);
  return inspectCoaRows(input.rows, (codes) => existingAccounts(codes));
}

export async function commitCoaImport(actor, input) {
  authorizeImport(actor);
  try {
    return await sequelize.transaction(async (transaction) => {
      const result = await inspectCoaRows(input.rows, (codes) => existingAccounts(codes, transaction));
      if (result.issues.length) throw new AppError('Data berubah atau tidak valid. Periksa ulang file sebelum import.', 409, 'COA_IMPORT_INVALID');
      const now = new Date();
      for (const row of [...result.rows].sort((a, b) => a.code.localeCompare(b.code))) {
        const record = await db.accounts.create({ id: randomUUID(), code: row.code, name: row.name, type: row.type || null, dr_cr: row.dr_cr || null, notes: row.notes || null, is_active: true, version: 1, created_at: now, updated_at: now }, { transaction });
        await db.master_revisions.create({ id: randomUUID(), entity_type: 'account', entity_id: record.id, version: 1, action: 'create', source: 'web', before_data: null, after_data: snapshotMaster('accounts', record), access_session_id: actor.accessSessionId, actor_label_snapshot: actor.actorLabel, created_at: now }, { transaction });
      }
      return { imported: result.rows.length };
    });
  } catch (error) {
    if (error instanceof UniqueConstraintError || ['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(error.original?.code))
      throw new AppError('Data berubah atau sedang digunakan. Periksa ulang file sebelum import.', 409, 'COA_IMPORT_DUPLICATE');
    throw error;
  }
}
