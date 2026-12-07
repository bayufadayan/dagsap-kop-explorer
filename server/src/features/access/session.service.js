import { createHash, randomBytes, randomUUID } from 'node:crypto';

import { db, sequelize } from '../../config/database.js';
import { env } from '../../config/env.js';
import { cookieSettings } from '../../middlewares/csrfProtection.js';
import { AppError } from '../../shared/AppError.js';
import { ADMIN_ONLY, READ_ONLY } from '../../shared/permissions.js';
import { isSessionIdle } from './idleSession.js';

const ACCESS_COOKIE = 'kop_access';
const REFRESH_COOKIE = 'kop_refresh';
export function hashToken(value) {
  return createHash('sha256').update(value).digest('hex');
}
export function randomToken() {
  return randomBytes(32).toString('base64url');
}
export function isLinkUsable(link, codes, now = new Date()) {
  if (!link || link.revoked_at || (link.expires_at && new Date(link.expires_at) <= now))
    return false;
  if (!codes.includes('explorer.view') || codes.some((code) => ADMIN_ONLY.has(code)))
    return false;
  if (!link.expires_at && codes.some((code) => !READ_ONLY.has(code))) return false;
  return true;
}
export function setSessionCookies(res, access, refresh) {
  res.cookie(ACCESS_COOKIE, access, {
    ...cookieSettings,
    httpOnly: true,
    maxAge: env.SESSION_ACCESS_MINUTES * 60 * 1000,
  });
  res.cookie(REFRESH_COOKIE, refresh, {
    ...cookieSettings,
    httpOnly: true,
    maxAge: env.SESSION_REFRESH_DAYS * 86400000,
  });
}
export function clearSessionCookies(res) {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE])
    res.clearCookie(name, { ...cookieSettings, httpOnly: true });
}
export async function createSession(accessType, subjectId, res) {
  const access = randomToken();
  const refresh = randomToken();
  const now = new Date();
  await db.access_sessions.create({
    id: randomUUID(),
    access_type: accessType,
    user_id: accessType === 'user' ? subjectId : null,
    share_link_id: accessType === 'share' ? subjectId : null,
    session_token_hash: hashToken(access),
    refresh_token_hash: hashToken(refresh),
    expires_at: new Date(now.getTime() + env.SESSION_ACCESS_MINUTES * 60000),
    refresh_expires_at: new Date(now.getTime() + env.SESSION_REFRESH_DAYS * 86400000),
    created_at: now,
    last_activity_at: now,
  });
  setSessionCookies(res, access, refresh);
}
export async function readPermissions(accessType, subjectId, transaction) {
  const where =
    accessType === 'user' ? { user_id: subjectId } : { share_link_id: subjectId };
  const junction = accessType === 'user' ? db.user_permissions : db.share_link_permissions;
  const entries = await junction.findAll({ where, attributes: ['permission_id'], transaction, ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}) });
  const perms = await db.permissions.findAll({
    where: { id: entries.map((entry) => entry.permission_id) }, transaction,
  });
  return perms.map((item) => item.code);
}
export async function getSessionActor(session, allowExpiredAccess = false, transaction) {
  if (
    !session ||
    session.revoked_at ||
    (!allowExpiredAccess && new Date(session.expires_at) <= new Date())
  )
    return null;
  if (session.access_type === 'user') {
    const user = await db.users.findByPk(session.user_id, { transaction, ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}) });
    if (!user?.is_active) return null;
    const permissions = await readPermissions('user', user.id, transaction);
    return {
      accessSessionId: session.id,
      accessType: 'user',
      userId: user.id,
      actorLabel: user.display_name,
      permissions,
      scopeType: 'all',
      scopeReportId: null,
      originScope: user.origin_scope ?? null,
    };
  }
  const link = await db.share_links.findByPk(session.share_link_id, { transaction, ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}) });
  let permissions = await readPermissions('share', session.share_link_id, transaction);
  if (!isLinkUsable(link, permissions)) return null;
  const creator = await db.users.findByPk(link.created_by_user_id, { transaction, ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}) });
  if (!creator) return null;
  if (creator.origin_scope !== null) {
    const creatorPermissions = await readPermissions('user', creator.id, transaction);
    permissions = permissions.filter((code) => creatorPermissions.includes(code));
    if (!permissions.includes('explorer.view')) return null;
  }
  let sharedView = null;
  if (link.saved_view_id) {
    const view = await db.saved_views.findByPk(link.saved_view_id, { transaction, ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}) });
    if (!view || view.deleted_at) return null;
    sharedView = { name: view.name, view_config: view.view_config };
  }
  return {
    accessSessionId: session.id,
    accessType: 'share',
    shareLinkId: link.id,
    actorLabel: link.recipient_label,
    permissions,
    scopeType: link.scope_type,
    scopeReportId: link.scope_report_id,
    originScope: creator.origin_scope ?? null,
    sharedView,
  };
}
export async function refreshSession(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw new AppError('Sesi tidak ditemukan', 401, 'UNAUTHENTICATED');
  let result;
  await sequelize.transaction(async (transaction) => {
    const session = await db.access_sessions.findOne({
      where: { refresh_token_hash: hashToken(token) },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (
      !session ||
      session.revoked_at ||
      !session.refresh_expires_at ||
      new Date(session.refresh_expires_at) <= new Date()
    )
      throw new AppError('Sesi telah kedaluwarsa', 401, 'SESSION_EXPIRED');
    const actor = await getSessionActor(session, true, transaction);
    if (!actor) throw new AppError('Akses sudah dicabut', 401, 'ACCESS_REVOKED');
    if (isSessionIdle(session)) throw new AppError('Sesi terkunci', 423, 'SESSION_LOCKED');
    const access = randomToken();
    const refresh = randomToken();
    const accessExpiry = new Date(Date.now() + env.SESSION_ACCESS_MINUTES * 60000);
    // Refresh is rotating and never extends the original refresh expiry.
    await session.update(
      {
        session_token_hash: hashToken(access),
        refresh_token_hash: hashToken(refresh),
        expires_at: accessExpiry,
        last_seen_at: new Date(),
      },
      { transaction }
    );
    result = { access, refresh, actor };
  });
  setSessionCookies(res, result.access, result.refresh);
  return result.actor;
}
export async function revokeSession(req, res) {
  const sessionHash = req.cookies?.[ACCESS_COOKIE]
    ? hashToken(req.cookies[ACCESS_COOKIE])
    : null;
  const refreshHash = req.cookies?.[REFRESH_COOKIE]
    ? hashToken(req.cookies[REFRESH_COOKIE])
    : null;
  if (sessionHash || refreshHash) {
    const { Op } = await import('sequelize');
    await db.access_sessions.update(
      { revoked_at: new Date() },
      {
        where: {
          [Op.or]: [
            { session_token_hash: sessionHash || '' },
            { refresh_token_hash: refreshHash || '' },
          ],
        },
      }
    );
  }
  clearSessionCookies(res);
}
export async function getSessionByCookie(req) {
  const token = req.cookies?.[ACCESS_COOKIE];
  if (!token) return null;
  return db.access_sessions.findOne({ where: { session_token_hash: hashToken(token) } });
}
