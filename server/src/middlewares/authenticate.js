import { isSessionIdle } from '../features/access/idleSession.js';
import { getSessionActor, getSessionByCookie } from '../features/access/session.service.js';
import { AppError } from '../shared/AppError.js';

export async function authenticate(req, res, next) {
  try {
    const session = await getSessionByCookie(req);
    const actor = await getSessionActor(session);
    if (!actor)
      throw new AppError('Sesi tidak valid atau akses dicabut', 401, 'UNAUTHENTICATED');
    if (isSessionIdle(session)) throw new AppError('Sesi terkunci', 423, 'SESSION_LOCKED');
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
