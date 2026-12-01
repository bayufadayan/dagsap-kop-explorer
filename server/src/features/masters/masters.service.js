import { randomUUID } from 'node:crypto';

import { Op, UniqueConstraintError } from 'sequelize';

import { db, sequelize } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import { normalizeOrigin } from '../../shared/originScope.js';
import {
  cleanMasterName,
  MASTER_TYPES,
  normalizeAccountCode,
  normalizeMasterName,
  snapshotMaster,
} from './masters.helper.js';

function modelFor(type) {
  return db[MASTER_TYPES[type].model];
}

function shapeData(type, input) {
  const result = {};
  if (input.name !== undefined) {
    result.name = type === 'kop-origins' ? input.name.trim() : cleanMasterName(input.name);
    if (type !== 'accounts')
      result.normalized_name =
        type === 'kop-origins'
          ? normalizeOrigin(result.name)
          : normalizeMasterName(result.name);
  }
  if (type === 'accounts' && input.code !== undefined)
    result.code = normalizeAccountCode(input.code);
  if (type === 'accounts') {
    for (const field of ['type', 'dr_cr', 'notes']) {
      if (input[field] !== undefined) result[field] = input[field]?.trim() || null;
    }
  }
  if (type === 'pic-mappings' && input.department_id !== undefined)
    result.department_id = input.department_id;
  if (type === 'depo-cabang' && input.aliases !== undefined)
    result.aliases = [...new Set(input.aliases.map(cleanMasterName))];
  if (type === 'depo-cabang') {
    for (const field of ['fina_department_code', 'fina_parent_department_code', 'parent_department_name']) {
      if (input[field] !== undefined) result[field] = input[field]?.trim() || null;
    }
  }
  if (input.is_active !== undefined) result.is_active = input.is_active;
  return result;
}

async function checkDepartment(type, departmentId, transaction) {
  if (type !== 'pic-mappings') return;
  const department = await db.departments.findByPk(departmentId, { transaction });
  if (!department || !department.is_active) {
    throw new AppError(
      'Divisi tidak ditemukan atau sedang nonaktif',
      422,
      'INACTIVE_DEPARTMENT'
    );
  }
}

async function logRevision(type, actor, action, before, after, reason, transaction) {
  await db.master_revisions.create(
    {
      id: randomUUID(),
      entity_type: MASTER_TYPES[type].entityType,
      entity_id: after.id,
      version: after.version,
      action,
      source: 'web',
      before_data: before,
      after_data: after,
      import_batch_id: null,
      import_row_id: null,
      access_session_id: actor.accessSessionId,
      actor_label_snapshot: actor.actorLabel,
      reason: reason || null,
      created_at: new Date(),
    },
    { transaction }
  );
}

function convertDuplicate(error) {
  if (
    error instanceof UniqueConstraintError ||
    error?.name === 'SequelizeUniqueConstraintError'
  ) {
    throw new AppError(
      'Master dengan identitas tersebut sudah ada. Jika nonaktif, aktifkan kembali record sebelumnya.',
      409,
      'MASTER_DUPLICATE'
    );
  }
  throw error;
}

export async function listMasters(type, actor, query) {
  const model = modelFor(type);
  const canManage = actor.permissions.includes('masters.manage');
  if (query.include_inactive === 'true' && !canManage) {
    throw new AppError(
      'Tidak memiliki permission untuk melihat master nonaktif',
      403,
      'FORBIDDEN'
    );
  }
  const where = {};
  if (query.include_inactive !== 'true') where.is_active = true;
  if (type === 'kop-origins' && actor.originScope !== null) {
    where.normalized_name = { [Op.in]: (actor.originScope || []).map(normalizeOrigin) };
  }
  if (type === 'pic-mappings' && query.department_id)
    where.department_id = query.department_id;
  if (query.q) {
    const like = `%${type === 'kop-origins' ? normalizeOrigin(query.q) : query.q}%`;
    where[Op.or] =
      type === 'accounts'
        ? [{ code: { [Op.like]: like } }, { name: { [Op.like]: like } }]
        : [{ [type === 'kop-origins' ? 'normalized_name' : 'name']: { [Op.like]: like } }];
  }

  // A link restricted to one report must not expose unrelated global master entries.
  if (actor.scopeType === 'report') {
    const source = await db.transactions.findAll({
      where: { report_id: actor.scopeReportId, deleted_at: null },
      attributes: ['account_id', 'department_id', 'pic_name', 'depo_cabang', 'asal_kop'],
    });
    if (type === 'accounts')
      where.id = {
        [Op.in]: [...new Set(source.map((row) => row.account_id).filter(Boolean))],
      };
    if (type === 'kop-origins') {
      const allowed = source
        .map((row) => row.asal_kop)
        .filter(Boolean)
        .map(normalizeOrigin);
      where.normalized_name = {
        [Op.in]:
          actor.originScope === null
            ? allowed
            : allowed.filter((name) =>
                (actor.originScope || []).map(normalizeOrigin).includes(name)
              ),
      };
    }
    if (type === 'departments')
      where.id = {
        [Op.in]: [...new Set(source.map((row) => row.department_id).filter(Boolean))],
      };
    if (type === 'depo-cabang')
      where.normalized_name = {
        [Op.in]: [
          ...new Set(
            source
              .map((row) => row.depo_cabang)
              .filter(Boolean)
              .map(normalizeMasterName)
          ),
        ],
      };
    if (type === 'pic-mappings') {
      const identities = new Map();
      for (const row of source) {
        if (row.department_id && row.pic_name) {
          const normalized = normalizeMasterName(row.pic_name);
          identities.set(`${row.department_id}:${normalized}`, {
            department_id: row.department_id,
            normalized_name: normalized,
          });
        }
      }
      const allowed = [...identities.values()];
      where[Op.and] = [{ [Op.or]: allowed.length ? allowed : [{ id: null }] }];
    }
  }
  const result = await model.findAndCountAll({
    where,
    order: [
      [type === 'accounts' ? 'code' : 'name', 'ASC'],
      ['id', 'ASC'],
    ],
    limit: query.limit,
    offset: (query.page - 1) * query.limit,
    ...(type === 'pic-mappings'
      ? {
          include: [
            {
              model: db.departments,
              as: 'department',
              attributes: ['id', 'name', 'is_active'],
            },
          ],
        }
      : {}),
  });
  return {
    rows: result.rows,
    total: result.count,
    page: query.page,
    limit: query.limit,
    total_pages: Math.max(1, Math.ceil(result.count / query.limit)),
  };
}

export async function createMaster(type, actor, input) {
  if (type === 'kop-origins' && actor.originScope !== null)
    throw new AppError(
      'Pembuatan Asal KOP memerlukan cakupan Semua Asal KOP',
      403,
      'ORIGIN_SCOPE_MASTER_RESTRICTED'
    );
  if (actor.scopeType === 'report')
    throw new AppError(
      'Pengelolaan master memerlukan akses seluruh laporan',
      403,
      'FORBIDDEN'
    );
  const payload = shapeData(type, input);
  try {
    return await sequelize.transaction(async (transaction) => {
      await checkDepartment(type, payload.department_id, transaction);
      const now = new Date();
      const model = modelFor(type);
      const record = await model.create(
        {
          id: randomUUID(),
          ...payload,
          is_active: true,
          version: 1,
          created_at: now,
          updated_at: now,
        },
        { transaction }
      );
      const after = snapshotMaster(type, record);
      await logRevision(type, actor, 'create', null, after, null, transaction);
      return after;
    });
  } catch (error) {
    convertDuplicate(error);
  }
}

export async function updateMaster(type, id, actor, input) {
  if (actor.originScope !== null)
    throw new AppError(
      'Perubahan master bersama memerlukan cakupan Semua Asal KOP',
      403,
      'ORIGIN_SCOPE_MASTER_RESTRICTED'
    );
  if (actor.scopeType === 'report')
    throw new AppError(
      'Pengelolaan master memerlukan akses seluruh laporan',
      403,
      'FORBIDDEN'
    );
  try {
    return await sequelize.transaction(async (transaction) => {
      const model = modelFor(type);
      const record = await model.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!record) throw new AppError('Master tidak ditemukan', 404, 'MASTER_NOT_FOUND');
      if (record.version !== input.expected_version)
        throw new AppError(
          'Master sudah berubah. Muat ulang sebelum menyimpan.',
          409,
          'MASTER_VERSION_CONFLICT'
        );
      const before = snapshotMaster(type, record);
      if (
        type === 'kop-origins' &&
        input.name !== undefined &&
        input.name.trim() !== record.name
      ) {
        throw new AppError(
          'Nama Asal KOP digunakan oleh transaksi dan hak akses. Pada tahap ini, kelola status aktif/nonaktif.',
          422,
          'ORIGIN_NAME_IMMUTABLE'
        );
      }
      const payload = shapeData(type, input);
      const afterValues = { ...before, ...payload };
      if (type === 'pic-mappings' && (afterValues.is_active || payload.department_id)) {
        await checkDepartment(type, afterValues.department_id, transaction);
      }
      const changed = Object.keys(payload).some(
        (field) => JSON.stringify(payload[field]) !== JSON.stringify(before[field])
      );
      if (!changed) return { changed: false, record: before };
      if (before.is_active && payload.is_active === false && !input.reason?.trim()) {
        throw new AppError(
          'Alasan penonaktifan wajib diisi',
          422,
          'DEACTIVATION_REASON_REQUIRED'
        );
      }
      const action =
        before.is_active && payload.is_active === false
          ? 'deactivate'
          : !before.is_active && payload.is_active === true
            ? 'restore'
            : 'update';
      await record.update(
        { ...payload, version: before.version + 1, updated_at: new Date() },
        { transaction }
      );
      const after = snapshotMaster(type, record);
      await logRevision(type, actor, action, before, after, input.reason, transaction);
      return { changed: true, record: after };
    });
  } catch (error) {
    convertDuplicate(error);
  }
}

export async function listMasterRevisions(actor, query) {
  if (actor.scopeType === 'report')
    throw new AppError('Audit master di luar cakupan laporan', 403, 'FORBIDDEN');
  const where = {};
  if (query.entity_type) where.entity_type = query.entity_type;
  if (query.entity_id) where.entity_id = query.entity_id;
  const result = await db.master_revisions.findAndCountAll({
    where,
    order: [
      ['created_at', 'DESC'],
      ['id', 'DESC'],
    ],
    limit: query.limit,
    offset: (query.page - 1) * query.limit,
  });
  return {
    rows: result.rows,
    total: result.count,
    page: query.page,
    limit: query.limit,
    total_pages: Math.max(1, Math.ceil(result.count / query.limit)),
  };
}
