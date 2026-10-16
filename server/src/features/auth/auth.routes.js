import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';

import { db } from '../../config/database.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { AppError } from '../../shared/AppError.js';
import { success } from '../../shared/http.js';
import { createSession, refreshSession, revokeSession } from '../access/session.service.js';

export const authRoutes = Router();
const loginSchema = z.object({
  username: z.string().min(1).max(80),
  password: z.string().min(1),
});
authRoutes.post('/login', async (req, res) => {
  const body = loginSchema.parse(req.body);
  const user = await db.users.findOne({ where: { username: body.username } });
  const authenticated =
    user?.is_active && (await bcrypt.compare(body.password, user.password_hash));
  if (!authenticated)
    throw new AppError('Username atau password salah', 401, 'INVALID_CREDENTIALS');
  await createSession('user', user.id, res);
  await user.update({ last_login_at: new Date(), updated_at: new Date() });
  return success(res, { display_name: user.display_name }, 'Login berhasil');
});
authRoutes.get('/me', authenticate, (req, res) => success(res, req.actor));
authRoutes.post('/refresh', async (req, res) => {
  const actor = await refreshSession(req, res);
  return success(res, actor, 'Sesi diperbarui');
});
authRoutes.post('/logout', async (req, res) => {
  await revokeSession(req, res);
  return res.status(204).end();
});
