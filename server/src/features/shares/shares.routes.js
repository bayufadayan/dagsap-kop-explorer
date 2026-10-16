import { Router } from 'express';

import {
  authenticate,
  authorize,
  requireLoginAccount,
} from '../../middlewares/authenticate.js';
import { success } from '../../shared/http.js';
import {
  createShareLink,
  listShareLinks,
  revokeShareLink,
  rotateShareLink,
  shareAccessHistory,
} from './shares.service.js';
import { createShareSchema, reasonSchema, shareIdSchema } from './shares.validation.js';

export const sharesRoutes = Router();
sharesRoutes.use(authenticate, requireLoginAccount, authorize('shares.manage'));

sharesRoutes.get('/', async (req, res) => success(res, await listShareLinks(req.actor)));
sharesRoutes.post('/', async (req, res) =>
  success(
    res,
    await createShareLink(
      req.actor,
      createShareSchema.parse(req.body),
      res.locals.requestId
    ),
    'Tautan dibuat; simpan sekarang karena token hanya ditampilkan sekali',
    201
  )
);
sharesRoutes.post('/:id/revoke', async (req, res) =>
  success(
    res,
    await revokeShareLink(
      req.actor,
      shareIdSchema.parse(req.params.id),
      reasonSchema.parse(req.body).reason,
      res.locals.requestId
    ),
    'Tautan dicabut'
  )
);
sharesRoutes.post('/:id/rotate', async (req, res) =>
  success(
    res,
    await rotateShareLink(
      req.actor,
      shareIdSchema.parse(req.params.id),
      reasonSchema.parse(req.body).reason,
      res.locals.requestId
    ),
    'Token diganti; salin tautan baru sekarang'
  )
);
sharesRoutes.get('/:id/audit', async (req, res) =>
  success(res, await shareAccessHistory(req.actor, shareIdSchema.parse(req.params.id)))
);
