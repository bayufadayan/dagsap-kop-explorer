import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';

import { db } from '../../config/database.js';
import {
  authenticate,
  authorize,
  requireLoginAccount,
} from '../../middlewares/authenticate.js';
import { AppError } from '../../shared/AppError.js';
import { success } from '../../shared/http.js';
import { createSession, refreshSession, revokeSession } from '../access/session.service.js';
import { getLockStatus, recordActivity, unlockSession } from './idleLock.service.js';
import { listSessionEvents } from './sessionEvents.service.js';

export const authRoutes = Router();
const loginSchema = z.object({
  username: z.string().min(1).max(80),
  password: z.string().min(1),
});
const sessionEventsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    search: z.string().trim().max(150).default(''),
    event: z.enum(['all', 'auth.login', 'auth.lock', 'auth.logout']).default('all'),
    range: z.enum(['all', 'today', '7d', '30d']).default('all'),
  })
  .strict();
authRoutes.post('/login', async (req, res) => {
  const body = loginSchema.parse(req.body);
  const user = await db.users.findOne({ where: { username: body.username } });
  const authenticated =
    user?.is_active && (await bcrypt.compare(body.password, user.password_hash));
  if (!authenticated)
    throw new AppError('Username atau password salah', 401, 'INVALID_CREDENTIALS');
  await createSession('user', user.id, res, user.display_name);
  return success(res, { display_name: user.display_name }, 'Login berhasil');
});
authRoutes.get('/me', authenticate, (req, res) => success(res, req.actor));
authRoutes.get(
  '/session-events',
  authenticate,
  requireLoginAccount,
  authorize('sessions.view'),
  async (req, res) => {
    const query = sessionEventsQuerySchema.parse(req.query);
    return success(res, await listSessionEvents(query));
  }
);
authRoutes.get('/lock-status', async (req, res) => {
  const { record } = z
    .object({ record: z.enum(['true', 'false']).default('true') })
    .strict()
    .parse(req.query);
  return success(res, await getLockStatus(req, { recordLock: record === 'true' }));
});
authRoutes.post('/activity', async (req, res) => {
  await recordActivity(req);
  return res.status(204).end();
});
authRoutes.post('/unlock', async (req, res) => {
  const { password } = z.object({ password: z.string().min(1).max(1024) }).strict().parse(req.body);
  return success(res, await unlockSession(req, res, password));
});
authRoutes.post('/refresh', async (req, res) => {
  const actor = await refreshSession(req, res);
  return success(res, actor, 'Sesi diperbarui');
});
authRoutes.post('/logout', async (req, res) => {
  await revokeSession(req, res);
  return res.status(204).end();
});
