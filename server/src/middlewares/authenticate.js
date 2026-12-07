import { sequelize } from '../config/database.js';
import { isSessionIdle } from '../features/access/idleSession.js';
import { getSessionActor, getSessionByCookie } from '../features/access/session.service.js';
import { recordLockEventOnce } from '../features/auth/sessionEvents.service.js';
import { AppError } from '../shared/AppError.js';

export async function authenticate(req, res, next) {
  try {
    const session = await getSessionByCookie(req);
    let actor = await getSessionActor(session);
    if (!actor)
      throw new AppError('Sesi tidak valid atau akses dicabut', 401, 'UNAUTHENTICATED');
    if (isSessionIdle(session)) {
      const lockStatus = await sequelize.transaction(async (transaction) => {
        const currentSession = await getSessionByCookie(req, transaction);
        const currentActor = await getSessionActor(currentSession, false, transaction);
        const locked = Boolean(currentActor && isSessionIdle(currentSession));
        if (locked) await recordLockEventOnce(currentSession, currentActor, transaction);
        return { actor: currentActor, locked };
      });
      if (!lockStatus.actor)
        throw new AppError('Sesi tidak valid atau akses dicabut', 401, 'UNAUTHENTICATED');
      if (lockStatus.locked) throw new AppError('Sesi terkunci', 423, 'SESSION_LOCKED');
      actor = lockStatus.actor;
    }
    req.actor = actor;
    next();
  } catch (error) {
    next(error);
  }
}
export function authorize(code) {
  return (req, res, next) =>
    req.actor?.permissions.includes(code)
      ? next()
      : next(new AppError('Tidak memiliki permission', 403, 'FORBIDDEN'));
}
export function requireLoginAccount(req, res, next) {
  return req.actor?.accessType === 'user'
    ? next()
    : next(new AppError('Hanya untuk akun login', 403, 'FORBIDDEN'));
}
// Future report/explorer features MUST use this on all reads and writes.
export function assertReportScope(actor, reportId) {
  if (actor.scopeType === 'report' && actor.scopeReportId !== reportId) {
    throw new AppError('Laporan tidak tersedia', 404, 'REPORT_NOT_FOUND');
  }
}
