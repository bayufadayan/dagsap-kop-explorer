import { randomUUID } from 'node:crypto';

import { Router } from 'express';
import { z } from 'zod';

import { db } from '../../config/database.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { AppError } from '../../shared/AppError.js';
import { success } from '../../shared/http.js';
import { getShareContext } from '../shares/shares.service.js';
import {
  createSession,
  hashToken,
  isLinkUsable,
  readPermissions,
} from './session.service.js';

export const accessRoutes = Router();
const redeemSchema = z.object({ token: z.string().min(32).max(512) });
accessRoutes.post('/redeem', async (req, res) => {
  const body = redeemSchema.parse(req.body);
  const link = await db.share_links.findOne({
    where: { token_hash: hashToken(body.token) },
  });
  const permissions = link ? await readPermissions('share', link.id) : [];
  if (!isLinkUsable(link, permissions))
    throw new AppError(
      'Tautan tidak valid atau sudah tidak aktif',
      401,
      'INVALID_SHARE_LINK'
    );
  if (
    link.saved_view_id &&
    !(await db.saved_views.findOne({ where: { id: link.saved_view_id, deleted_at: null } }))
  ) {
    throw new AppError(
      'Saved View pada tautan sudah tidak tersedia',
      401,
      'INVALID_SHARE_LINK'
    );
  }
  await createSession('share', link.id, res);
  await link.update({ last_used_at: new Date(), updated_at: new Date() });
  await db.access_audit_logs.create({
    id: randomUUID(),
    event_type: 'share.redeemed',
    share_link_id: link.id,
    actor_label_snapshot: link.recipient_label,
    created_at: new Date(),
    request_id: res.locals.requestId,
    after_data: {
      scope_type: link.scope_type,
      scope_report_id: link.scope_report_id,
      permissions,
    },
  });
  return success(
    res,
    { recipient_label: link.recipient_label },
    'Akses berhasil diberikan'
  );
});

accessRoutes.get('/context', authenticate, async (req, res) =>
  success(res, await getShareContext(req.actor))
);
