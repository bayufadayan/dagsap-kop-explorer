import { randomUUID } from 'node:crypto';

import { Op, Transaction, UniqueConstraintError } from 'sequelize';
import { z } from 'zod';

import { db, sequelize } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import { normalizeOrigin } from '../../shared/originScope.js';
import { snapshotMaster } from './masters.helper.js';
import { validateMasterBody } from './masters.validation.js';

export const originImportSchema = z.object({
  rows: z.array(z.object({
    row_number: z.number().int().min(2).max(1048576),
    name: z.string().max(4 * 1024 * 1024),
  }).strict()).min(1).max(1000),
}).strict();

function checkActor(actor) {
  if (actor.originScope !== null)
    throw new AppError(
      'Import Asal KOP memerlukan cakupan Semua Asal KOP',
      403,
      'ORIGIN_SCOPE_MASTER_RESTRICTED'
    );
  if (actor.scopeType === 'report')
    throw new AppError('Import Asal KOP memerlukan akses seluruh laporan', 403, 'FORBIDDEN');
}

function findExisting(normalizedNames, transaction) {
  return db.kop_origin_masters.findAll({
    where: { normalized_name: { [Op.in]: [...new Set(normalizedNames)] } },
    attributes: ['normalized_name'],
    transaction,
    ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}),
  });
}

export async function inspectOriginRows(input, findMatches) {
  const issues = [];
  const rows = input.map(({ row_number, name }) => {
    try {
      const value = validateMasterBody('kop-origins', 'create', { name });
      const normalized_name = normalizeOrigin(value.name);
      if (Array.from(normalized_name).length > 150) {
        issues.push({
          row_number,
          code: name,
          message: 'Nama Asal KOP melebihi 150 karakter setelah normalisasi',
        });
        return null;
      }
      return {
        row_number,
        name: value.name,
        normalized_name,
      };
    } catch (error) {
      issues.push({
        row_number,
        code: name,
        message: error.issues?.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ') || 'Data tidak valid',
      });
      return null;
    }
  }).filter(Boolean);

  for (const [index, row] of rows.entries()) {
    if (rows.some((other, otherIndex) => index !== otherIndex && other.normalized_name === row.normalized_name))
      issues.push({ row_number: row.row_number, code: row.name, message: 'Asal KOP duplikat dalam file' });
  }

  const existing = rows.length
    ? await findMatches(rows.map((row) => row.normalized_name))
    : [];
  for (const row of rows) {
    if (existing.some((item) => item.normalized_name === row.normalized_name))
      issues.push({ row_number: row.row_number, code: row.name, message: 'Asal KOP sudah terdaftar' });
  }

  issues.sort((a, b) => a.row_number - b.row_number);
  return { rows, issues };
}

export async function previewOriginImport(actor, input) {
  checkActor(actor);
  return inspectOriginRows(input.rows, (names) => findExisting(names));
}

export async function commitOriginImport(actor, input) {
  checkActor(actor);
  try {
    return await sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE },
      async (transaction) => {
        const result = await inspectOriginRows(input.rows, (names) => findExisting(names, transaction));
        if (result.issues.length)
          throw new AppError('Data berubah atau tidak valid. Periksa ulang file sebelum import.', 409, 'ORIGIN_IMPORT_INVALID');

        const now = new Date();
        for (const row of [...result.rows].sort((a, b) => a.normalized_name.localeCompare(b.normalized_name))) {
          const record = await db.kop_origin_masters.create({
            id: randomUUID(),
            name: row.name,
            normalized_name: row.normalized_name,
            is_active: true,
            version: 1,
            created_at: now,
            updated_at: now,
          }, { transaction });
          await db.master_revisions.create({
            id: randomUUID(),
            entity_type: 'kop_origin',
            entity_id: record.id,
            version: 1,
            action: 'create',
            source: 'web',
            before_data: null,
            after_data: snapshotMaster('kop-origins', record),
            import_batch_id: null,
            import_row_id: null,
            access_session_id: actor.accessSessionId,
            actor_label_snapshot: actor.actorLabel,
            reason: null,
            created_at: now,
          }, { transaction });
        }
        return { imported: result.rows.length };
      },
    );
  } catch (error) {
    if (
      error instanceof UniqueConstraintError ||
      ['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(error.original?.code)
    )
      throw new AppError('Data berubah atau sedang digunakan. Periksa ulang file sebelum import.', 409, 'ORIGIN_IMPORT_DUPLICATE');
    throw error;
  }
}
