import bcrypt from 'bcryptjs';

import { db, sequelize } from '../../config/database.js';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/AppError.js';
import { isSessionIdle } from '../access/idleSession.js';
import { getSessionActor, hashToken, randomToken, setSessionCookies } from '../access/session.service.js';
import { recordLockEventOnce } from './sessionEvents.service.js';

async function sessionFromRefresh(req, transaction) {
  const token = req.cookies?.kop_refresh;
  if (!token) throw new AppError('Sesi tidak ditemukan', 401, 'UNAUTHENTICATED');
  const session = await db.access_sessions.findOne({
    where: { refresh_token_hash: hashToken(token) },
    ...(transaction ? { transaction, lock: transaction.LOCK.UPDATE } : {}),
  });
  if (!session || session.revoked_at || !session.refresh_expires_at || new Date(session.refresh_expires_at) <= new Date())
    throw new AppError('Sesi telah kedaluwarsa', 401, 'SESSION_EXPIRED');
  const actor = await getSessionActor(session, true, transaction);
  if (!actor) throw new AppError('Akses sudah dicabut', 401, 'ACCESS_REVOKED');
  return { session, actor };
}

export async function getLockStatus(req, { recordLock = true } = {}) {
  return sequelize.transaction(async (transaction) => {
    const { session, actor } = await sessionFromRefresh(req, transaction);
    const locked = isSessionIdle(session);
    if (locked && recordLock) await recordLockEventOnce(session, actor, transaction);
    return {
      actor,
      locked,
      last_activity_at: session.last_activity_at || session.created_at,
      server_time: new Date(),
    };
  });
}

export async function recordActivity(req) {
  const locked = await sequelize.transaction(async (transaction) => {
    const { session, actor } = await sessionFromRefresh(req, transaction);
    if (actor.accessType !== 'user') return;
    if (isSessionIdle(session)) {
      await recordLockEventOnce(session, actor, transaction);
      return true;
    }
    await session.update({ last_activity_at: new Date() }, { transaction });
    return false;
  });
  if (locked) throw new AppError('Sesi terkunci', 423, 'SESSION_LOCKED');
}

export async function unlockSession(req, res, password) {
  const result = await sequelize.transaction(async (transaction) => {
    const { session, actor } = await sessionFromRefresh(req, transaction);
    if (actor.accessType !== 'user') throw new AppError('Hanya untuk akun login', 403, 'FORBIDDEN');
    const user = await db.users.findByPk(actor.userId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!user?.is_active || !(await bcrypt.compare(password, user.password_hash)))
      throw new AppError('Password salah', 401, 'INVALID_CREDENTIALS');
    const access = randomToken();
    const refresh = randomToken();
    await session.update({
      session_token_hash: hashToken(access), refresh_token_hash: hashToken(refresh),
      expires_at: new Date(Date.now() + env.SESSION_ACCESS_MINUTES * 60000), last_activity_at: new Date(),
    }, { transaction });
    return { access, refresh, actor };
  });
  setSessionCookies(res, result.access, result.refresh);
  return result.actor;
}
