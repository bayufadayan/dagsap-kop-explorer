import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';

import { authenticate, authorize, requireLoginAccount } from '../../middlewares/authenticate.js';
import { AppError } from '../../shared/AppError.js';
import { success } from '../../shared/http.js';
import { commitOfficialImport, getImportReview } from './imports.commit.js';
import { listImportHistory } from './imports.history.js';
import { previewImportCommit } from './imports.preview.js';
import {
  listRollbackBatches,
  previewImportRollback,
  rollbackImportBatch,
} from './imports.rollback.js';
import { rollbackBatchSchema } from './imports.rollback.validation.js';
import {
  cancelImportDraft,
  getImportDraft,
  getImportDraftRows,
  prepareOfficialImport,
} from './imports.service.js';
import {
  commitImportSchema,
  importIdSchema,
  validatePrepareFields,
} from './imports.validation.js';

export const importsRoutes = Router();
importsRoutes.use(authenticate);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024,
    files: 1,
    fields: 9,
    fieldSize: 8 * 1024 * 1024,
  },
}).single('file');
const importHistoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    search: z.string().trim().max(150).default(''),
    asal_kop: z.string().trim().max(150).optional(),
    period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
    status: z
      .enum([
        'all',
        'processing',
        'review',
        'committed',
        'failed',
        'cancelled',
        'partially_rolled_back',
        'rolled_back',
      ])
      .default('all'),
  })
  .strict();
function receiveFile(req, res, next) {
  upload(req, res, (error) => {
    if (!error) return next();
    return next(
      new AppError(
        error.code === 'LIMIT_FILE_SIZE' ? 'File maksimal 8 MB' : 'File upload tidak valid',
        error.code === 'LIMIT_FILE_SIZE' ? 413 : 422,
        'INVALID_UPLOAD'
      )
    );
  });
}

importsRoutes.post(
  '/prepare',
  authorize('imports.create'),
  receiveFile,
  async (req, res) => {
    let fields;
    try {
      fields = validatePrepareFields(req.body);
    } catch (error) {
      if (error.name === 'ZodError') throw error;
      throw new AppError(error.message, 422, 'INVALID_MAPPING');
    }
    const data = await prepareOfficialImport(req.actor, req.file, fields);
    return success(res, data, 'Hasil validasi resmi tersedia untuk review', 201);
  }
);
importsRoutes.get('/history', requireLoginAccount, authorize('imports.upload_history.view'), async (req, res) => {
  const query = importHistoryQuerySchema.parse(req.query);
  return success(res, await listImportHistory(req.actor, query));
});
importsRoutes.get('/:id', authorize('imports.create'), async (req, res) => {
  return success(res, await getImportDraft(req.actor, importIdSchema.parse(req.params.id)));
});
importsRoutes.get('/:id/rows', authorize('imports.create'), async (req, res) => {
  const options = z
    .object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(50),
      filter: z
        .enum([
          'all',
          'manual',
          'new',
          'exact_duplicate',
          'ambiguous',
          'invalid',
          'historical_match',
          'period_candidate',
          'amount_candidate',
          'master_conflicts',
        ])
        .default('all'),
      issue: z.string().trim().min(1).max(300).optional(),
    })
    .strict()
    .parse(req.query);
  const result = await getImportDraftRows(
    req.actor,
    importIdSchema.parse(req.params.id),
    options.page,
    options.limit,
    options.filter,
    options.issue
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
importsRoutes.post('/:id/cancel', authorize('imports.create'), async (req, res) => {
  return success(
    res,
    await cancelImportDraft(req.actor, importIdSchema.parse(req.params.id)),
    'Draft dibatalkan'
  );
});

importsRoutes.get('/:id/review', authorize('imports.create'), async (req, res) => {
  return success(
    res,
    await getImportReview(req.actor, importIdSchema.parse(req.params.id))
  );
});

importsRoutes.post('/:id/commit', authorize('imports.create'), async (req, res) => {
  const data = await commitOfficialImport(
    req.actor,
    importIdSchema.parse(req.params.id),
    commitImportSchema.parse(req.body)
  );
  return success(res, data, 'Import berhasil disimpan secara atomik');
});

importsRoutes.post('/:id/preview', authorize('imports.create'), async (req, res) => {
  return success(
    res,
    await previewImportCommit(
      req.actor,
      importIdSchema.parse(req.params.id),
      commitImportSchema.parse(req.body)
    )
  );
});

// Rollback is an Admin-only compensating workflow, not draft cancellation.
importsRoutes.get('/rollback/batches', authorize('imports.rollback'), async (req, res) => {
  return success(res, await listRollbackBatches(req.actor));
});
importsRoutes.get(
  '/:id/rollback-preview',
  authorize('imports.rollback'),
  async (req, res) => {
    return success(
      res,
      await previewImportRollback(req.actor, importIdSchema.parse(req.params.id))
    );
  }
);
importsRoutes.post('/:id/rollback', authorize('imports.rollback'), async (req, res) => {
  return success(
    res,
    await rollbackImportBatch(
      req.actor,
      importIdSchema.parse(req.params.id),
      rollbackBatchSchema.parse(req.body)
    ),
    'Rollback batch diproses'
  );
});
