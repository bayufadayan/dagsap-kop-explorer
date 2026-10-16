import { randomUUID } from 'node:crypto';

import { Router } from 'express';
import { z } from 'zod';

import { db, sequelize } from '../../config/database.js';
import {
  authenticate,
  authorize,
  requireLoginAccount,
} from '../../middlewares/authenticate.js';
import { AppError } from '../../shared/AppError.js';
import { success } from '../../shared/http.js';

export const permissionRoutes = Router();
// Keep the management guard scoped to its own URLs. Other /api/v1 routes
// (including share-link Explorer reads) must not be intercepted here.
permissionRoutes.use(
  ['/permissions', '/users'],
  authenticate,
  requireLoginAccount,
  authorize('users.permissions.manage')
);
permissionRoutes.get('/permissions', async (req, res) => {
  const rows = await db.permissions.findAll({
    order: [['code', 'ASC']],
    attributes: ['id', 'code', 'name', 'description', 'can_assign_to_share'],
  });
  return success(res, rows);
});
permissionRoutes.get('/users', async (req, res) => {
  const rows = await db.users.findAll({
    attributes: ['id', 'username', 'display_name', 'is_active', 'created_at'],
    order: [['created_at', 'ASC']],
  });
  return success(res, rows);
});
permissionRoutes.get('/users/:id/permissions', async (req, res) => {
  const rows = await db.user_permissions.findAll({ where: { user_id: req.params.id } });
  const all = await db.permissions.findAll({
    where: { id: rows.map((row) => row.permission_id) },
  });
  return success(
    res,
    all.map((row) => row.code)
  );
});
const bodySchema = z.object({
  permissions: z.array(z.string().max(100)).min(0),
  reason: z.string().max(1000).optional(),
});
permissionRoutes.put('/users/:id/permissions', async (req, res) => {
  const body = bodySchema.parse(req.body);
  if (new Set(body.permissions).size !== body.permissions.length)
    throw new AppError('Permission duplikat', 422, 'DUPLICATE_PERMISSION');
  const changed = await sequelize.transaction(async (transaction) => {
    const target = await db.users.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!target) throw new AppError('User tidak ditemukan', 404, 'USER_NOT_FOUND');
    const existing = await db.user_permissions.findAll({
      where: { user_id: target.id },
      transaction,
    });
    const perms = await db.permissions.findAll({
      where: { code: body.permissions },
      transaction,
    });
    if (perms.length !== body.permissions.length)
      throw new AppError('Permission tidak dikenal', 422, 'UNKNOWN_PERMISSION');
    const all = await db.permissions.findAll({
      where: { id: existing.map((item) => item.permission_id) },
      transaction,
    });
    const before = all.map((item) => item.code).sort();
    const after = [...body.permissions].sort();
    if (target.id === req.actor.userId && !after.includes('users.permissions.manage')) {
      throw new AppError(
        'Tidak bisa mencabut izin pengelolaan akun sendiri',
        409,
        'SELF_LOCKOUT_BLOCKED'
      );
    }
    if (JSON.stringify(before) === JSON.stringify(after)) return false;
    await db.user_permissions.destroy({ where: { user_id: target.id }, transaction }); // Junction mapping only; no historical user access data deleted. Audit append-only.
    await db.user_permissions.bulkCreate(
      perms.map((item) => ({
        id: randomUUID(),
        user_id: target.id,
        permission_id: item.id,
        created_at: new Date(),
      })),
      { transaction }
    );
    await db.access_audit_logs.create(
      {
        id: randomUUID(),
        event_type: 'user.permissions_updated',
        target_user_id: target.id,
        performed_by_user_id: req.actor.userId,
        access_session_id: req.actor.accessSessionId,
        actor_label_snapshot: req.actor.actorLabel,
        before_data: before,
        after_data: after,
        reason: body.reason || null,
        request_id: res.locals.requestId,
        created_at: new Date(),
      },
      { transaction }
    );
    return true;
  });
  return success(res, { changed }, 'Permission diperbarui');
});
