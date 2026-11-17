import { randomUUID } from 'node:crypto';

import bcrypt from 'bcryptjs';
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
import { canAccessOrigin, normalizeOrigin } from '../../shared/originScope.js';
import { resolveActiveOrigin } from '../masters/originMaster.service.js';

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
  const [rows, assignments, permissions] = await Promise.all([
    db.users.findAll({
      attributes: [
        'id',
        'username',
        'display_name',
        'origin_scope',
        'is_active',
        'created_at',
      ],
      order: [['created_at', 'ASC']],
    }),
    db.user_permissions.findAll({ attributes: ['user_id', 'permission_id'] }),
    db.permissions.findAll({ attributes: ['id', 'code'] }),
  ]);
  const codes = new Map(permissions.map((item) => [item.id, item.code]));
  const byUser = new Map();
  for (const item of assignments) {
    if (!byUser.has(item.user_id)) byUser.set(item.user_id, []);
    const code = codes.get(item.permission_id);
    if (code) byUser.get(item.user_id).push(code);
  }
  return success(
    res,
    rows.map((row) => ({ ...row.toJSON(), permissions: byUser.get(row.id) || [] }))
  );
});
permissionRoutes.get('/users/origins/available', async (req, res) => {
  const rows = await db.kop_origin_masters.findAll({
    where: { is_active: true },
    attributes: ['name'],
    raw: true,
  });
  const names = [
    ...new Set([
      ...rows.map((row) => row.name).filter((name) => canAccessOrigin(req.actor, name)),
    ]),
  ];
  return success(
    res,
    names.sort((a, b) => a.localeCompare(b, 'id'))
  );
});

function assertManageScope(actor, scope) {
  if (actor.originScope === null) return;
  if (!Array.isArray(scope) || scope.some((origin) => !canAccessOrigin(actor, origin)))
    throw new AppError(
      'Tidak dapat mengelola akun di luar cakupan Asal KOP sendiri',
      403,
      'ORIGIN_OUT_OF_SCOPE'
    );
}

function checkedScope(scope) {
  if (scope === null) return null;
  const cleaned = scope.map((item) => item.trim());
  if (new Set(cleaned.map(normalizeOrigin)).size !== cleaned.length)
    throw new AppError('Asal KOP duplikat', 422, 'DUPLICATE_ORIGIN');
  return cleaned;
}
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
  const changed = await sequelize.transaction(async (transaction) => {
    const target = await db.users.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!target) throw new AppError('User tidak ditemukan', 404, 'USER_NOT_FOUND');
    assertManageScope(req.actor, target.origin_scope);
    return replaceAccountPermissions(
      target,
      body.permissions,
      req.actor,
      res.locals.requestId,
      transaction,
      body.reason
    );
  });
  return success(res, { changed }, 'Permission diperbarui');
});

const accountSchema = z
  .object({
    username: z.string().trim().min(1).max(80),
    display_name: z.string().trim().min(1).max(150),
    permissions: z.array(z.string().max(100)).max(100),
    origin_scope: z
      .array(z.string().trim().min(1).max(150))
      .min(1)
      .max(500)
      .nullable()
      .optional(),
  })
  .strict();
const passwordSchema = z
  .string()
  .min(8, 'Kata sandi minimal 8 karakter')
  .refine(
    (password) => Buffer.byteLength(password, 'utf8') <= 72,
    'Kata sandi maksimal 72 byte'
  );
export const createAccountSchema = accountSchema.extend({
  password: passwordSchema,
  is_active: z.boolean().optional(),
});
export const updateAccountSchema = accountSchema.extend({
  password: passwordSchema.optional(),
});

async function replaceAccountPermissions(
  target,
  codes,
  actor,
  requestId,
  transaction,
  reason
) {
  if (new Set(codes).size !== codes.length)
    throw new AppError('Permission duplikat', 422, 'DUPLICATE_PERMISSION');
  if (target.id === actor.userId && !codes.includes('users.permissions.manage'))
    throw new AppError(
      'Tidak bisa mencabut izin pengelolaan akun sendiri',
      409,
      'SELF_LOCKOUT_BLOCKED'
    );
  const [permissions, existing] = await Promise.all([
    db.permissions.findAll({ where: { code: codes }, transaction }),
    db.user_permissions.findAll({ where: { user_id: target.id }, transaction }),
  ]);
  if (permissions.length !== codes.length)
    throw new AppError('Permission tidak dikenal', 422, 'UNKNOWN_PERMISSION');
  const previous = await db.permissions.findAll({
    where: { id: existing.map((item) => item.permission_id) },
    transaction,
  });
  const before = previous.map((item) => item.code).sort();
  const after = [...codes].sort();
  if (JSON.stringify(before) === JSON.stringify(after)) return false;
  await db.user_permissions.destroy({ where: { user_id: target.id }, transaction });
  await db.user_permissions.bulkCreate(
    permissions.map((item) => ({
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
      performed_by_user_id: actor.userId,
      access_session_id: actor.accessSessionId,
      actor_label_snapshot: actor.actorLabel,
      before_data: before,
      after_data: after,
      reason: reason || null,
      request_id: requestId,
      created_at: new Date(),
    },
    { transaction }
  );
  return true;
}

async function saveAccount(req, res, isNew) {
  const body = (isNew ? createAccountSchema : updateAccountSchema).parse(req.body);
  const id = isNew ? randomUUID() : z.string().uuid().parse(req.params.id);
  const passwordHash = body.password ? await bcrypt.hash(body.password, 12) : null;
  try {
    await sequelize.transaction(async (transaction) => {
      const now = new Date();
      let target;
      let requestedScope =
        body.origin_scope === undefined
          ? isNew
            ? null
            : undefined
          : checkedScope(body.origin_scope);
      if (requestedScope !== undefined) assertManageScope(req.actor, requestedScope);
      if (isNew) {
        if (Array.isArray(requestedScope))
          requestedScope = await Promise.all(
            requestedScope.map((name) => resolveActiveOrigin(req.actor, name, transaction))
          );
        target = await db.users.create(
          {
            id,
            username: body.username,
            display_name: body.display_name,
            origin_scope: requestedScope,
            password_hash: passwordHash,
            is_active: body.is_active ?? true,
            created_at: now,
            updated_at: now,
          },
          { transaction }
        );
      } else {
        target = await db.users.findByPk(id, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (!target) throw new AppError('Akun tidak ditemukan', 404, 'USER_NOT_FOUND');
        assertManageScope(req.actor, target.origin_scope);
        if (Array.isArray(requestedScope))
          requestedScope = await Promise.all(
            requestedScope.map((name) =>
              (target.origin_scope || []).some(
                (current) => normalizeOrigin(current) === normalizeOrigin(name)
              )
                ? name
                : resolveActiveOrigin(req.actor, name, transaction)
            )
          );
      }
      const before = isNew
        ? null
        : {
            username: target.username,
            display_name: target.display_name,
            origin_scope: target.origin_scope,
          };
      await replaceAccountPermissions(
        target,
        body.permissions,
        req.actor,
        res.locals.requestId,
        transaction
      );
      if (!isNew)
        await target.update(
          {
            username: body.username,
            display_name: body.display_name,
            ...(requestedScope !== undefined ? { origin_scope: requestedScope } : {}),
            ...(passwordHash ? { password_hash: passwordHash } : {}),
            updated_at: now,
          },
          { transaction }
        );
      if (!isNew && passwordHash)
        await db.access_sessions.update(
          { revoked_at: now },
          { where: { user_id: id, revoked_at: null }, transaction }
        );
      const after = {
        username: body.username,
        display_name: body.display_name,
        origin_scope: requestedScope === undefined ? target.origin_scope : requestedScope,
        ...(isNew ? { is_active: body.is_active ?? true } : {}),
      };
      if (isNew || passwordHash || JSON.stringify(before) !== JSON.stringify(after)) {
        await db.access_audit_logs.create(
          {
            id: randomUUID(),
            event_type: isNew ? 'user.created' : 'user.updated',
            target_user_id: id,
            performed_by_user_id: req.actor.userId,
            access_session_id: req.actor.accessSessionId,
            actor_label_snapshot: req.actor.actorLabel,
            before_data: before,
            after_data:
              !isNew && passwordHash ? { ...after, password_changed: true } : after,
            request_id: res.locals.requestId,
            created_at: now,
          },
          { transaction }
        );
      }
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError')
      throw new AppError('Username sudah digunakan', 409, 'USERNAME_TAKEN');
    throw error;
  }
  return success(res, { id }, isNew ? 'Akun dibuat' : 'Akun diperbarui', isNew ? 201 : 200);
}

permissionRoutes.post('/users', (req, res) => saveAccount(req, res, true));
permissionRoutes.put('/users/:id', (req, res) => saveAccount(req, res, false));
permissionRoutes.patch('/users/:id/status', async (req, res) => {
  const id = z.string().uuid().parse(req.params.id);
  const { is_active: active } = z
    .object({ is_active: z.boolean() })
    .strict()
    .parse(req.body);
  if (id === req.actor.userId && !active)
    throw new AppError(
      'Tidak bisa menonaktifkan akun sendiri',
      409,
      'SELF_LOCKOUT_BLOCKED'
    );
  await sequelize.transaction(async (transaction) => {
    const target = await db.users.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!target) throw new AppError('Akun tidak ditemukan', 404, 'USER_NOT_FOUND');
    assertManageScope(req.actor, target.origin_scope);
    if (Boolean(target.is_active) === active) return;
    const now = new Date();
    await target.update({ is_active: active, updated_at: now }, { transaction });
    if (!active)
      await db.access_sessions.update(
        { revoked_at: now },
        {
          where: { user_id: id, revoked_at: null },
          transaction,
        }
      );
    await db.access_audit_logs.create(
      {
        id: randomUUID(),
        event_type: active ? 'user.activated' : 'user.deactivated',
        target_user_id: id,
        performed_by_user_id: req.actor.userId,
        access_session_id: req.actor.accessSessionId,
        actor_label_snapshot: req.actor.actorLabel,
        before_data: { is_active: !active },
        after_data: { is_active: active },
        request_id: res.locals.requestId,
        created_at: now,
      },
      { transaction }
    );
  });
  return success(res, { is_active: active }, 'Status akun diperbarui');
});
