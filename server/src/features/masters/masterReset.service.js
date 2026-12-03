import { createHash, randomUUID } from 'node:crypto';

import { Op, Transaction } from 'sequelize';
import { z } from 'zod';

import { db, sequelize } from '../../config/database.js';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/AppError.js';
import { normalizeOrigin } from '../../shared/originScope.js';
import { getSessionActor } from '../access/session.service.js';
import { MASTER_TYPES, normalizeMasterName } from './masters.helper.js';

export const masterResetTypeSchema = z.enum(['accounts', 'departments', 'pic-mappings', 'depo-cabang', 'kop-origins']);
export const masterResetPreviewSchema = z.object({ type: masterResetTypeSchema }).strict();
export const masterResetExecuteSchema = z.object({ preview_id: z.string().uuid() }).strict();

export function assertMasterResetAccess(actor, type) {
  if (actor.accessType !== 'user' || actor.scopeType === 'report' || actor.originScope !== null || !actor.permissions.includes(`masters.reset.${type}`))
    throw new AppError('Reset memerlukan permission jenis master dan akses seluruh Asal KOP', 403, 'FORBIDDEN');
}

function isExpiredDraft(batch, cutoff) {
  return batch.status === 'review' && cutoff && batch.updated_at && new Date(batch.updated_at) < new Date(cutoff);
}

export function analyzeResetConflicts(type, data, actor = { permissions: [] }, cutoff = null) {
  const conflicts = [];
  const ids = new Set(data.masters.map((item) => item.id));
  const identities = [...data.masters, ...data.revisions.filter((item) => ids.has(item.entity_id)).flatMap((item) => [item.before_data, item.after_data]).filter(Boolean)];
  const names = new Set(identities.flatMap((item) => [item.name, ...(item.aliases || [])]).filter(Boolean).map(normalizeMasterName));
  const matches = (value) => value && names.has(normalizeMasterName(value));
  const uses = (row) => type === 'accounts' ? ids.has(row.account_id)
    : type === 'departments' ? ids.has(row.department_id)
      : type === 'pic-mappings' ? matches(row.pic_name)
        : type === 'depo-cabang' ? matches(row.depo_cabang) : matches(row.asal_kop);
  const used = data.transactions.filter(uses).length;
  if (used) conflicts.push(`${used} transaksi termasuk transaksi Terhapus masih menggunakan master ini.`);
  const historic = (data.transactionRevisions || []).filter((row) => (row.before_data && uses(row.before_data)) || (row.after_data && uses(row.after_data))).length;
  if (historic) conflicts.push(`${historic} riwayat transaksi masih merujuk master ini.`);
  const pics = type === 'departments' ? data.pics.filter((row) => ids.has(row.department_id)).length : 0;
  if (pics) conflicts.push(`${pics} PIC Mapping masih terhubung ke Divisi ini.`);
  if (type === 'kop-origins') {
    const origins = new Set(data.masters.map((item) => normalizeOrigin(item.name)));
    const users = data.users.filter((user) => Array.isArray(user.origin_scope) && user.origin_scope.some((origin) => origins.has(normalizeOrigin(origin)))).length;
    if (users) conflicts.push(`${users} akun memiliki cakupan Asal KOP ini.`);
    const originBatches = data.batches.filter((batch) => matches(batch.asal_kop)).length;
    if (originBatches) conflicts.push(`${originBatches} batch import masih merujuk Asal KOP ini.`);
  }
  const viewKeys = type === 'accounts' ? ['account_id', 'account_ids'] : type === 'departments' ? ['department_id', 'department_ids'] : type === 'depo-cabang' ? ['depo_cabang', 'depo_cabangs'] : type === 'kop-origins' ? ['asal_kop', 'asal_kops'] : [];
  const views = (data.savedViews || []).filter((view) => {
    const filters = view.view_config?.filters || {};
    return viewKeys.some((key) => (Array.isArray(filters[key]) ? filters[key] : [filters[key]]).some((value) => ids.has(value) || matches(value)));
  }).length;
  if (views) conflicts.push(`${views} Saved View masih merujuk master ini.`);
  const batchesById = new Map(data.batches.map((batch) => [batch.id, batch]));
  const rollback = new Set(data.revisions.filter((row) => row.import_batch_id && !['rolled_back', 'cancelled', 'failed'].includes(batchesById.get(row.import_batch_id)?.status)).map((row) => row.import_batch_id));
  if (rollback.size) {
    const filenames = actor.permissions.includes('imports.history.view') ? `: ${[...rollback].map((id) => batchesById.get(id)?.filename || id).join(', ')}` : '';
    conflicts.push(`${rollback.size} batch import masih membutuhkan riwayat master untuk rollback${filenames}.`);
  }
  if (data.batches.some((batch) => ['processing', 'review'].includes(batch.status) && !isExpiredDraft(batch, cutoff))) conflicts.push('Masih ada import dalam proses atau peninjauan. Selesaikan terlebih dahulu.');
  return conflicts;
}

async function collect(type, transaction, lock, actor, cutoff) {
  const options = { transaction, raw: true, ...(lock ? { lock: transaction.LOCK.UPDATE } : {}) };
  const mapping = MASTER_TYPES[type];
  const masters = await db[mapping.model].findAll(options);
  const ids = masters.map((row) => row.id);
  const transactionColumn = type === 'accounts' ? 'account_id' : type === 'departments' ? 'department_id' : null;
  const referenceColumn = transactionColumn || (type === 'pic-mappings' ? 'pic_name' : type === 'depo-cabang' ? 'depo_cabang' : 'asal_kop');
  const txWhere = transactionColumn ? { [transactionColumn]: { [Op.in]: ids } } : {};
  const jsonPath = sequelize.literal(`'$.${referenceColumn}'`);
  const revisionWhere = transactionColumn ? { [Op.or]: ['before_data', 'after_data'].map((field) => sequelize.where(sequelize.fn('JSON_UNQUOTE', sequelize.fn('JSON_EXTRACT', sequelize.col(field), jsonPath)), { [Op.in]: ids })) } : {};
  const [revisions, batches, transactions, pics, users, revisionValues, savedViews] = await Promise.all([
    db.master_revisions.findAll({ ...options, where: { entity_type: mapping.entityType }, attributes: ['id', 'version', 'entity_id', 'import_batch_id', 'compensates_revision_id', 'before_data', 'after_data'] }),
    db.import_batches.findAll({ ...options, attributes: ['id', 'status', 'asal_kop', 'filename', 'updated_at'] }),
    ids.length ? db.transactions.findAll({ ...options, where: txWhere, attributes: ['id', referenceColumn, 'deleted_at'] }) : [],
    type === 'departments' && ids.length ? db.pic_mappings.findAll({ ...options, where: { department_id: { [Op.in]: ids } }, attributes: ['id', 'department_id'] }) : [],
    type === 'kop-origins' && ids.length ? db.users.findAll({ ...options, attributes: ['id', 'origin_scope'] }) : [],
    ids.length ? db.transaction_revisions.findAll({ ...options, where: revisionWhere, attributes: ['id', ...['before_data', 'after_data'].map((field) => [sequelize.fn('JSON_UNQUOTE', sequelize.fn('JSON_EXTRACT', sequelize.col(field), jsonPath)), field])] }) : [],
    ids.length && type !== 'pic-mappings' ? db.saved_views.findAll({ ...options, where: { deleted_at: null }, attributes: ['id', 'view_config'] }) : [],
  ]);
  const transactionRevisions = revisionValues.map((row) => ({ id: row.id, before_data: { [referenceColumn]: row.before_data }, after_data: { [referenceColumn]: row.after_data } }));
  const data = { masters, revisions, batches, transactions, pics, users, transactionRevisions, savedViews };
  return { ...data, conflicts: analyzeResetConflicts(type, data, actor, cutoff) };
}

function digest(data) {
  return createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.entries(data).map(([key, rows]) => [key, [...rows].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))])))).digest('hex');
}

export async function previewMasterReset(actor, input) {
  const { type } = masterResetPreviewSchema.parse(input);
  assertMasterResetAccess(actor, type);
  const cutoff = new Date(Date.now() - env.IMPORT_DRAFT_RETENTION_DAYS * 86400000).toISOString();
  const data = await sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ }, (transaction) => collect(type, transaction, false, actor, cutoff));
  const id = randomUUID();
  const state = { type, cutoff, digest: digest(data), conflicts: data.conflicts, counts: { masters: data.masters.length, revisions: data.revisions.length, expired_drafts: data.batches.filter((batch) => isExpiredDraft(batch, cutoff)).length }, expires_at: new Date(Date.now() + 600000).toISOString(), state: 'preview' };
  await db.access_audit_logs.create({ id, event_type: 'masters.reset.preview', performed_by_user_id: actor.userId, access_session_id: actor.accessSessionId, actor_label_snapshot: actor.actorLabel, after_data: state, created_at: new Date() });
  return { preview_id: id, ...state };
}

export async function executeMasterReset(actor, input, requestId) {
  const { preview_id: id } = masterResetExecuteSchema.parse(input);
  try {
    return await sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
      const audit = await db.access_audit_logs.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
      if (!audit || audit.event_type !== 'masters.reset.preview' || audit.performed_by_user_id !== actor.userId || audit.access_session_id !== actor.accessSessionId)
        throw new AppError('Preview reset tidak ditemukan atau sudah digunakan.', 409, 'MASTER_RESET_PREVIEW_INVALID');
      const state = audit.after_data;
      const session = await db.access_sessions.findByPk(actor.accessSessionId, { transaction, lock: transaction.LOCK.UPDATE });
      const currentActor = await getSessionActor(session, false, transaction);
      if (!currentActor || currentActor.userId !== actor.userId) throw new AppError('Sesi tidak berlaku lagi.', 403, 'FORBIDDEN');
      assertMasterResetAccess(currentActor, masterResetTypeSchema.parse(state.type));
      if (Date.parse(state.expires_at) <= Date.now() || state.conflicts.length) throw new AppError('Preview kedaluwarsa atau masih memiliki konflik.', 409, 'MASTER_RESET_CONFLICT');
      const data = await collect(state.type, transaction, true, currentActor, state.cutoff);
      if (data.conflicts.length || digest(data) !== state.digest) throw new AppError('Data berubah. Buat preview reset baru.', 409, 'MASTER_RESET_CHANGED');
      const expiredDraftIds = data.batches.filter((batch) => isExpiredDraft(batch, state.cutoff)).map((batch) => batch.id);
      if (expiredDraftIds.length) await db.import_batches.update({ status: 'cancelled', updated_at: new Date() }, { where: { id: { [Op.in]: expiredDraftIds }, status: 'review' }, transaction });
      const ids = data.revisions.map((item) => item.id);
      if (ids.length) {
        const external = await db.master_revisions.count({ where: { compensates_revision_id: { [Op.in]: ids }, id: { [Op.notIn]: ids } }, transaction });
        if (external) throw new AppError('Riwayat master masih dirujuk riwayat lain.', 409, 'MASTER_RESET_CONFLICT');
        await db.master_revisions.update({ compensates_revision_id: null }, { where: { id: { [Op.in]: ids } }, transaction });
        await db.master_revisions.destroy({ where: { id: { [Op.in]: ids } }, transaction });
      }
      await db[MASTER_TYPES[state.type].model].destroy({ where: {}, transaction });
      const result = { type: state.type, counts: state.counts };
      await audit.update({ event_type: 'masters.reset.succeeded', after_data: { state: 'succeeded', result }, request_id: requestId }, { transaction });
      return result;
    });
  } catch (error) {
    if (['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT', 'ER_ROW_IS_REFERENCED_2'].includes(error.original?.code)) throw new AppError('Data sedang digunakan atau berubah. Buat preview baru.', 409, 'MASTER_RESET_BUSY');
    throw error;
  }
}
