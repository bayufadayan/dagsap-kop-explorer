import { randomUUID } from 'node:crypto';

import { Transaction, UniqueConstraintError } from 'sequelize';
import { z } from 'zod';

import { db, sequelize } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import { cleanMasterName, normalizeMasterName, snapshotMaster } from './masters.helper.js';
import { validateMasterBody } from './masters.validation.js';

export const departmentImportSchema = z.object({ rows: z.array(z.object({
  row_number: z.number().int().min(2).max(1000000), name: z.string().max(1000),
  fina_department_code: z.string().max(1000).optional(), fina_parent_department_code: z.string().max(1000).optional(),
  parent_department_name: z.string().max(1000).optional(),
}).strict()).min(1).max(1000) }).strict();

export async function inspectDepartmentRows(input, findExisting) {
  const issues = [];
  const rows = input.map(({ row_number, ...fields }) => {
    try {
      const value = validateMasterBody('depo-cabang', 'create', { ...fields, name: cleanMasterName(fields.name) });
      return { row_number, ...value, normalized_name: normalizeMasterName(value.name) };
    } catch (error) {
      issues.push({ row_number, code: fields.name, message: error.issues?.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ') || 'Data tidak valid' });
      return null;
    }
  }).filter(Boolean);
  for (const [index, row] of rows.entries()) {
    if (rows.some((other, otherIndex) => index !== otherIndex && other.normalized_name.localeCompare(row.normalized_name, 'id', { sensitivity: 'base' }) === 0))
      issues.push({ row_number: row.row_number, code: row.name, message: 'Nama Departemen duplikat dalam file' });
  }
  const existing = rows.length ? await findExisting(rows.map((row) => row.normalized_name)) : [];
  for (const row of rows) {
    if (existing.some((item) => [item.normalized_name, ...(item.aliases || []).map(normalizeMasterName)].some((value) => value.localeCompare(row.normalized_name, 'id', { sensitivity: 'base' }) === 0)))
      issues.push({ row_number: row.row_number, code: row.name, message: 'Departemen sudah ada' });
  }
  issues.sort((a, b) => a.row_number - b.row_number);
  return { rows, issues };
}

function checkActor(actor) {
  if (actor.scopeType === 'report') throw new AppError('Import Departemen memerlukan akses seluruh laporan', 403, 'FORBIDDEN');
}
function existing(transaction) {
  return db.depo_cabang_masters.findAll({ attributes: ['normalized_name', 'aliases'], transaction, ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}) });
}
export async function previewDepartmentImport(actor, input) {
  checkActor(actor);
  return inspectDepartmentRows(input.rows, () => existing());
}
export async function commitDepartmentImport(actor, input) {
  checkActor(actor);
  try {
    return await sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
      const result = await inspectDepartmentRows(input.rows, () => existing(transaction));
      if (result.issues.length) throw new AppError('Data berubah atau tidak valid. Periksa ulang file.', 409, 'DEPARTMENT_IMPORT_INVALID');
      const now = new Date();
      for (const row of [...result.rows].sort((a, b) => a.normalized_name.localeCompare(b.normalized_name))) {
        const record = await db.depo_cabang_masters.create({ id: randomUUID(), name: row.name, normalized_name: row.normalized_name, aliases: [], fina_department_code: row.fina_department_code || null, fina_parent_department_code: row.fina_parent_department_code || null, parent_department_name: row.parent_department_name || null, is_active: true, version: 1, created_at: now, updated_at: now }, { transaction });
        await db.master_revisions.create({ id: randomUUID(), entity_type: 'depo_cabang', entity_id: record.id, version: 1, action: 'create', source: 'web', before_data: null, after_data: snapshotMaster('depo-cabang', record), access_session_id: actor.accessSessionId, actor_label_snapshot: actor.actorLabel, created_at: now }, { transaction });
      }
      return { imported: result.rows.length };
    });
  } catch (error) {
    if (error instanceof UniqueConstraintError || ['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(error.original?.code))
      throw new AppError('Data berubah atau sedang digunakan. Periksa ulang file.', 409, 'DEPARTMENT_IMPORT_DUPLICATE');
    throw error;
  }
}
