import { randomBytes, timingSafeEqual } from 'node:crypto';

import { clientOrigins } from '../config/clientOrigins.js';
import { env } from '../config/env.js';
import { AppError } from '../shared/AppError.js';

export const cookieSettings = {
  secure: env.SESSION_COOKIE_SECURE === 'true',
  sameSite: 'lax',
  path: '/',
};
export function issueCsrf(req, res) {
  const existingToken = req.cookies?.kop_csrf;

  const csrf =
    typeof existingToken === 'string' && /^[a-f0-9]{64}$/.test(existingToken)
      ? existingToken
      : randomBytes(32).toString('hex');
  res.cookie('kop_csrf', csrf, {
    ...cookieSettings,
    httpOnly: false,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return res.json({
    success: true,
    message: 'CSRF siap',
    data: { csrf_token: csrf },
    meta: { request_id: res.locals.requestId },
  });
}
export function enforceCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (!clientOrigins.includes(req.get('origin')))
    return next(new AppError('Origin tidak diizinkan', 403, 'INVALID_ORIGIN'));
  const cookie = req.cookies?.kop_csrf;
  const header = req.get('x-csrf-token');
  if (!cookie || !header || typeof header !== 'string')
    return next(new AppError('CSRF token tidak ada', 403, 'CSRF_REQUIRED'));
  const a = Buffer.from(cookie, 'utf8');
  const b = Buffer.from(header, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b))
    return next(new AppError('CSRF token tidak cocok', 403, 'CSRF_INVALID'));
  next();
}
