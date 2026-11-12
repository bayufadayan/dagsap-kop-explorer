import { randomUUID } from 'node:crypto';

import { db, sequelize } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import { hashToken, randomToken } from '../access/session.service.js';

const columns = [
  'id',
  'recipient_label',
  'saved_view_id',
  'scope_type',
  'scope_report_id',
  'expires_at',
  'revoked_at',
  'last_used_at',
  'created_at',
  'updated_at',
];

async function permissionCodes(linkId, transaction) {
  const junctions = await db.share_link_permissions.findAll({
    where: { share_link_id: linkId },
    transaction,
  });
  const rows = await db.permissions.findAll({
    where: { id: junctions.map((row) => row.permission_id) },
    transaction,
  });
  return rows.map((row) => row.code).sort();
}

async function serializeLink(link, transaction) {
  return {
    ...Object.fromEntries(columns.map((key) => [key, link[key]])),
    permissions: await permissionCodes(link.id, transaction),
  };
}

function eventData(actor, linkId, requestId, eventType, beforeData, afterData, reason) {
  return {
    id: randomUUID(),
    event_type: eventType,
    share_link_id: linkId,
    performed_by_user_id: actor.userId,
    access_session_id: actor.accessSessionId,
    actor_label_snapshot: actor.actorLabel,
    before_data: beforeData,
    after_data: afterData,
    reason: reason || null,
    request_id: requestId,
    created_at: new Date(),
  };
}

async function verifyTarget(input, actor, transaction) {
  if (input.saved_view_id) {
    const view = await db.saved_views.findOne({
      where: { id: input.saved_view_id, owner_user_id: actor.userId, deleted_at: null },
      transaction,
    });
    if (!view)
      throw new AppError(
        'Saved View tidak ditemukan atau bukan milik kamu',
        422,
        'SHARE_VIEW_NOT_FOUND'
      );
  }
  if (input.scope_type === 'report') {
    const report = await db.reports.findByPk(input.scope_report_id, { transaction });
    if (!report)
      throw new AppError(
        'Laporan untuk pembatasan akses tidak ditemukan',
        422,
        'SHARE_REPORT_NOT_FOUND'
      );
  }
}

export async function listShareLinks(actor) {
  const rows = await db.share_links.findAll({
    where: { created_by_user_id: actor.userId },
    order: [['created_at', 'DESC']],
    limit: 200,
  });
  return Promise.all(rows.map((row) => serializeLink(row)));
}

export async function createShareLink(actor, input, requestId) {
  if (
    actor.originScope !== null &&
    input.permissions.some((code) => !actor.permissions.includes(code))
  )
    throw new AppError(
      'Tautan tidak dapat memiliki izin melebihi izin akun',
      403,
      'FORBIDDEN'
    );
  return sequelize.transaction(async (transaction) => {
    const count = await db.share_links.count({
      where: { created_by_user_id: actor.userId },
      transaction,
    });
    if (count >= 200)
      throw new AppError('Maksimal 200 link per pengelola', 422, 'SHARE_LIMIT');
    await verifyTarget(input, actor, transaction);
    const permissions = await db.permissions.findAll({
      where: { code: input.permissions },
      transaction,
    });
    if (permissions.length !== input.permissions.length)
      throw new AppError(
        'Izin tidak ditemukan dalam database; periksa seed',
        422,
        'UNKNOWN_PERMISSION'
      );
    const token = randomToken();
    const now = new Date();
    const link = await db.share_links.create(
      {
        id: randomUUID(),
        token_hash: hashToken(token),
        recipient_label: input.recipient_label,
        created_by_user_id: actor.userId,
        saved_view_id: input.saved_view_id,
        scope_type: input.scope_type,
        scope_report_id: input.scope_report_id,
        expires_at: input.expires_at ? new Date(input.expires_at) : null,
        created_at: now,
        updated_at: now,
      },
      { transaction }
    );
    await db.share_link_permissions.bulkCreate(
      permissions.map((permission) => ({
        id: randomUUID(),
        share_link_id: link.id,
        permission_id: permission.id,
        created_at: now,
      })),
      { transaction }
    );
    await db.access_audit_logs.create(
      eventData(
        actor,
        link.id,
        requestId,
        'share.created',
        null,
        {
          recipient_label: link.recipient_label,
          scope_type: link.scope_type,
          scope_report_id: link.scope_report_id,
          saved_view_id: link.saved_view_id,
          expires_at: link.expires_at,
          permissions: input.permissions,
        },
        'Tautan baru'
      ),
      { transaction }
    );
    return { ...(await serializeLink(link, transaction)), token };
  });
}

async function getOwnedForUpdate(actor, id, transaction) {
  const row = await db.share_links.findOne({
    where: { id, created_by_user_id: actor.userId },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!row) throw new AppError('Share Link tidak ditemukan', 404, 'SHARE_NOT_FOUND');
  return row;
}

export async function revokeShareLink(actor, id, reason, requestId) {
  return sequelize.transaction(async (transaction) => {
    const link = await getOwnedForUpdate(actor, id, transaction);
    if (link.revoked_at)
      throw new AppError('Share Link sudah dicabut', 409, 'SHARE_REVOKED');
    const now = new Date();
    await link.update({ revoked_at: now, updated_at: now }, { transaction });
    await db.access_sessions.update(
      { revoked_at: now },
      { where: { share_link_id: id, revoked_at: null }, transaction }
    );
    await db.access_audit_logs.create(
      eventData(
        actor,
        id,
        requestId,
        'share.revoked',
        { revoked_at: null },
        { revoked_at: now },
        reason
      ),
      { transaction }
    );
    return { id, revoked_at: now };
  });
}

export async function rotateShareLink(actor, id, reason, requestId) {
  return sequelize.transaction(async (transaction) => {
    const link = await getOwnedForUpdate(actor, id, transaction);
    if (link.revoked_at || (link.expires_at && new Date(link.expires_at) <= new Date()))
      throw new AppError('Share Link sudah tidak aktif', 409, 'SHARE_INACTIVE');
    const token = randomToken();
    await link.update(
      { token_hash: hashToken(token), updated_at: new Date() },
      { transaction }
    );
    await db.access_sessions.update(
      { revoked_at: new Date() },
      { where: { share_link_id: id, revoked_at: null }, transaction }
    );
    await db.access_audit_logs.create(
      eventData(
        actor,
        id,
        requestId,
        'share.rotated',
        null,
        { sessions_revoked: true },
        reason
      ),
      { transaction }
    );
    return { ...(await serializeLink(link, transaction)), token };
  });
}

export async function shareAccessHistory(actor, id) {
  const link = await db.share_links.findOne({
    where: { id, created_by_user_id: actor.userId },
  });
  if (!link) throw new AppError('Share Link tidak ditemukan', 404, 'SHARE_NOT_FOUND');
  return db.access_audit_logs.findAll({
    where: { share_link_id: id },
    attributes: ['id', 'event_type', 'actor_label_snapshot', 'reason', 'created_at'],
    order: [['created_at', 'DESC']],
    limit: 100,
  });
}

export async function getShareContext(actor) {
  if (actor.accessType !== 'share') return { access_type: 'user' };
  const link = await db.share_links.findByPk(actor.shareLinkId);
  if (!link) throw new AppError('Tautan tidak tersedia', 401, 'INVALID_SHARE_LINK');
  return {
    access_type: 'share',
    recipient_label: link.recipient_label,
    scope_type: link.scope_type,
    scope_report_id: link.scope_report_id,
    saved_view: actor.sharedView
      ? { name: actor.sharedView.name, view_config: actor.sharedView.view_config }
      : null,
  };
}
