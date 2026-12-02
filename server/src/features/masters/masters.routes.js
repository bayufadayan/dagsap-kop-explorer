import { Router } from 'express';
import { z } from 'zod';

import { authenticate, authorize } from '../../middlewares/authenticate.js';
import { AppError } from '../../shared/AppError.js';
import { success } from '../../shared/http.js';
import { coaImportSchema, commitCoaImport, previewCoaImport } from './coaImport.service.js';
import { commitDepartmentImport, departmentImportSchema, previewDepartmentImport } from './departmentImport.service.js';
import { commitDivisionImport, divisionImportSchema, previewDivisionImport } from './divisionImport.service.js';
import { executeMasterReset, previewMasterReset } from './masterReset.service.js';
import {
  createMaster,
  listMasterRevisions,
  listMasters,
  updateMaster,
} from './masters.service.js';
import {
  masterIdSchema,
  masterQuerySchema,
  masterTypeSchema,
  validateMasterBody,
} from './masters.validation.js';
import { commitOriginImport, originImportSchema, previewOriginImport } from './originImport.service.js';

export const mastersRoutes = Router();
mastersRoutes.use(authenticate);

mastersRoutes.post('/reset/preview', async (req, res) =>
  success(res, await previewMasterReset(req.actor, req.body), 'Preview reset master selesai')
);
mastersRoutes.post('/reset/execute', async (req, res) =>
  success(res, await executeMasterReset(req.actor, req.body, res.locals.requestId), 'Reset master selesai')
);

mastersRoutes.post('/depo-cabang/import/preview', authorize('masters.manage'), async (req, res) =>
  success(res, await previewDepartmentImport(req.actor, departmentImportSchema.parse(req.body)), 'Pemeriksaan Departemen selesai')
);
mastersRoutes.post('/depo-cabang/import/commit', authorize('masters.manage'), async (req, res) =>
  success(res, await commitDepartmentImport(req.actor, departmentImportSchema.parse(req.body)), 'Import Departemen selesai')
);

mastersRoutes.post('/accounts/import/preview', authorize('masters.manage'), async (req, res) =>
  success(res, await previewCoaImport(req.actor, coaImportSchema.parse(req.body)), 'Pemeriksaan COA selesai')
);
mastersRoutes.post('/accounts/import/commit', authorize('masters.manage'), async (req, res) =>
  success(res, await commitCoaImport(req.actor, coaImportSchema.parse(req.body)), 'Import COA selesai')
);

mastersRoutes.post('/departments/import/preview', authorize('masters.manage'), async (req, res) =>
  success(res, await previewDivisionImport(req.actor, divisionImportSchema.parse(req.body)), 'Pemeriksaan Divisi selesai')
);
mastersRoutes.post('/departments/import/commit', authorize('masters.manage'), async (req, res) =>
  success(res, await commitDivisionImport(req.actor, divisionImportSchema.parse(req.body)), 'Import Divisi selesai')
);
mastersRoutes.post('/kop-origins/import/preview', authorize('masters.manage'), async (req, res) =>
  success(res, await previewOriginImport(req.actor, originImportSchema.parse(req.body)), 'Pemeriksaan Asal KOP selesai')
);
mastersRoutes.post('/kop-origins/import/commit', authorize('masters.manage'), async (req, res) =>
  success(res, await commitOriginImport(req.actor, originImportSchema.parse(req.body)), 'Import Asal KOP selesai')
);

const revisionsQuerySchema = z
  .object({
    entity_type: z
      .enum(['account', 'department', 'pic_mapping', 'depo_cabang', 'kop_origin'])
      .optional(),
    entity_id: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();

mastersRoutes.get('/revisions', authorize('audit.view'), async (req, res) => {
  const result = await listMasterRevisions(
    req.actor,
    revisionsQuerySchema.parse(req.query)
  );
  return res.json({
    success: true,
    message: 'Berhasil',
    data: result.rows,
    meta: {
      request_id: res.locals.requestId,
      page: result.page,
      limit: result.limit,
      total: result.total,
      total_pages: result.total_pages,
    },
  });
});

mastersRoutes.get(
  '/:type',
  authorize('explorer.view'),
  (req, res, next) => {
    // Read-only share links use scoped /explorer/options; do not expose global master lists.
    if (
      req.actor.accessType === 'share' &&
      !req.actor.permissions.some((code) =>
        ['transactions.create', 'transactions.edit', 'imports.create'].includes(code)
      )
    ) {
      return next(
        new AppError(
          'Daftar master lengkap tidak tersedia untuk tautan baca',
          403,
          'FORBIDDEN'
        )
      );
    }
    next();
  },
  async (req, res) => {
    const type = masterTypeSchema.parse(req.params.type);
    const result = await listMasters(type, req.actor, masterQuerySchema.parse(req.query));
    return res.json({
      success: true,
      message: 'Berhasil',
      data: result.rows,
      meta: {
        request_id: res.locals.requestId,
        page: result.page,
        limit: result.limit,
        total: result.total,
        total_pages: result.total_pages,
      },
    });
  }
);

mastersRoutes.post('/:type', authorize('masters.manage'), async (req, res) => {
  const type = masterTypeSchema.parse(req.params.type);
  const data = await createMaster(
    type,
    req.actor,
    validateMasterBody(type, 'create', req.body)
  );
  return success(res, data, 'Master berhasil ditambahkan', 201);
});

mastersRoutes.patch('/:type/:id', authorize('masters.manage'), async (req, res) => {
  const type = masterTypeSchema.parse(req.params.type);
  const result = await updateMaster(
    type,
    masterIdSchema.parse(req.params.id),
    req.actor,
    validateMasterBody(type, 'update', req.body)
  );
  return success(
    res,
    result,
    result.changed ? 'Master berhasil diperbarui' : 'Tidak ada perubahan'
  );
});
