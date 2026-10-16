import { Router } from 'express';

import {
  authenticate,
  authorize,
  requireLoginAccount,
} from '../../middlewares/authenticate.js';
import { success } from '../../shared/http.js';
import {
  createSavedView,
  deleteSavedView,
  getSavedView,
  listSavedViews,
  updateSavedView,
} from './views.service.js';
import {
  createSavedViewSchema,
  deleteSavedViewSchema,
  savedViewIdSchema,
  updateSavedViewSchema,
} from './views.validation.js';

export const viewsRoutes = Router();
viewsRoutes.use(authenticate, requireLoginAccount, authorize('views.manage'));

viewsRoutes.get('/', async (req, res) => success(res, await listSavedViews(req.actor)));
viewsRoutes.get('/:id', async (req, res) =>
  success(res, await getSavedView(req.actor, savedViewIdSchema.parse(req.params.id)))
);
viewsRoutes.post('/', async (req, res) =>
  success(
    res,
    await createSavedView(req.actor, createSavedViewSchema.parse(req.body)),
    'Saved View berhasil dibuat',
    201
  )
);
viewsRoutes.patch('/:id', async (req, res) =>
  success(
    res,
    await updateSavedView(
      req.actor,
      savedViewIdSchema.parse(req.params.id),
      updateSavedViewSchema.parse(req.body)
    ),
    'Saved View berhasil diperbarui'
  )
);
viewsRoutes.post('/:id/delete', async (req, res) =>
  success(
    res,
    await deleteSavedView(
      req.actor,
      savedViewIdSchema.parse(req.params.id),
      deleteSavedViewSchema.parse(req.body).expected_version
    ),
    'Saved View dihapus'
  )
);
