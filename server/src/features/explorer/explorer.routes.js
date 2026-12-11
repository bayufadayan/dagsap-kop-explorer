import { randomUUID } from 'node:crypto';

import { Router } from 'express';

import { db } from '../../config/database.js';
import { authenticate, authorize } from '../../middlewares/authenticate.js';
import { success } from '../../shared/http.js';
import { exportExplorerWorkbook } from '../export/explorerExport.service.js';
import { editKasbonAmount, editRealization, listKasbons, releaseKasbon } from '../kasbon/kasbon.service.js';
import { editKasbonAmountSchema, releaseKasbonSchema } from '../kasbon/kasbon.validation.js';
import { getExplorerChart } from './explorer.charts.js';
import { getExplorerPivot, getExplorerPivotDetails } from './explorer.pivot.js';
import {
  getOptions,
  getReport,
  getReports,
  getSummary,
  getTransaction,
  getTransactionPosition,
  getTransactions,
} from './explorer.service.js';
import {
  chartQuerySchema,
  explorerFiltersSchema,
  exportQuerySchema,
  optionsQuerySchema,
  pivotDetailsQuerySchema,
  pivotQuerySchema,
  reportIdSchema,
  reportQuerySchema,
  transactionsQuerySchema,
} from './explorer.validation.js';
import {
  createTransactions,
  validateManualTransactions,
} from './transactionCreate.service.js';
import {
  createTransactionsSchema,
  validateTransactionsSchema,
} from './transactionCreate.validation.js';
import { editTransaction, getTransactionRevisions } from './transactionEdit.service.js';
import {
  editTransactionSchema,
  transactionHistoryQuerySchema,
} from './transactionEdit.validation.js';
import {
  changeTransactionDeletion,
  getDeletedTransactions,
} from './transactionTrash.service.js';
import {
  deletedTransactionsQuerySchema,
  transactionTrashActionSchema,
} from './transactionTrash.validation.js';

export const explorerRoutes = Router();
explorerRoutes.use(authenticate, authorize('explorer.view'));
// Audit each share-link read, including filtered queries and detail requests.
explorerRoutes.use(async (req, res, next) => {
  if (req.actor.accessType !== 'share' || req.method !== 'GET') return next();
  try {
    await db.access_audit_logs.create({
      id: randomUUID(),
      event_type: 'share.read',
      share_link_id: req.actor.shareLinkId,
      access_session_id: req.actor.accessSessionId,
      actor_label_snapshot: req.actor.actorLabel,
      after_data: { path: req.path },
      request_id: res.locals.requestId,
      created_at: new Date(),
    });
    next();
  } catch (error) {
    next(error);
  }
});

explorerRoutes.get('/kasbons', async (req, res) => {
  const query = transactionsQuerySchema.parse(req.query);
  return success(res, await listKasbons(req.actor, query));
});

explorerRoutes.post('/kasbons/:id/release', authorize('transactions.edit'), async (req, res) =>
  success(res, await releaseKasbon(req.actor, reportIdSchema.parse(req.params.id), releaseKasbonSchema.parse(req.body)), 'Kasbon berhasil dirilis')
);

explorerRoutes.patch('/kasbons/:id/realization', authorize('transactions.edit'), async (req, res) =>
  success(res, await editRealization(req.actor, reportIdSchema.parse(req.params.id), releaseKasbonSchema.parse(req.body)), 'Realisasi berhasil diperbarui')
);

explorerRoutes.patch('/kasbons/:id/amount', authorize('transactions.edit'), async (req, res) =>
  success(res, await editKasbonAmount(req.actor, reportIdSchema.parse(req.params.id), editKasbonAmountSchema.parse(req.body)), 'Jumlah kasbon berhasil diperbarui')
);

explorerRoutes.get('/reports', async (req, res) => {
  const data = await getReports(req.actor, reportQuerySchema.parse(req.query));
  return success(res, data);
});

explorerRoutes.get('/reports/:id', async (req, res) => {
  const data = await getReport(req.actor, reportIdSchema.parse(req.params.id));
  return success(res, data);
});

explorerRoutes.get('/transactions', async (req, res) => {
  const result = await getTransactions(req.actor, transactionsQuerySchema.parse(req.query));
  return res.json({
    success: true,
    message: 'Berhasil',
    data: result.data,
    meta: { request_id: res.locals.requestId, ...result.pagination, insert_gaps: result.insert_gaps },
  });
});

explorerRoutes.get('/transactions/:id/position', async (req, res) => {
  const result = await getTransactionPosition(req.actor, reportIdSchema.parse(req.params.id), transactionsQuerySchema.parse(req.query));
  return success(res, result);
});

explorerRoutes.get('/transactions/:id', async (req, res) => {
  const data = await getTransaction(req.actor, reportIdSchema.parse(req.params.id));
  return success(res, data);
});

explorerRoutes.get('/explorer/summary', async (req, res) => {
  const data = await getSummary(req.actor, explorerFiltersSchema.parse(req.query));
  return success(res, data);
});

explorerRoutes.get('/explorer/chart', async (req, res) => {
  return success(res, await getExplorerChart(req.actor, chartQuerySchema.parse(req.query)));
});

explorerRoutes.get('/explorer/pivot', async (req, res) => {
  return success(res, await getExplorerPivot(req.actor, pivotQuerySchema.parse(req.query)));
});

explorerRoutes.get('/explorer/pivot/details', async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  return success(
    res,
    await getExplorerPivotDetails(req.actor, pivotDetailsQuerySchema.parse(req.query))
  );
});

explorerRoutes.get('/explorer/export', authorize('explorer.export'), async (req, res) => {
  const filters = exportQuerySchema.parse(req.query);
  const buffer = await exportExplorerWorkbook(req.actor, filters, res.locals.requestId);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="Kas_Operasional_DEE_Export.xlsx"');
  res.setHeader('Cache-Control', 'private, no-store');
  return res.send(buffer);
});

explorerRoutes.get('/explorer/options', async (req, res) => {
  const data = await getOptions(req.actor, optionsQuerySchema.parse(req.query));
  return success(res, data);
});

explorerRoutes.patch(
  '/transactions/:id',
  authorize('transactions.edit'),
  async (req, res) => {
    const result = await editTransaction(
      req.actor,
      reportIdSchema.parse(req.params.id),
      editTransactionSchema.parse(req.body)
    );
    return success(
      res,
      result,
      result.changed ? 'Transaksi berhasil diperbarui' : 'Tidak ada perubahan'
    );
  }
);

explorerRoutes.post(
  '/transactions/manual/validate',
  authorize('transactions.create'),
  async (req, res) => {
    const result = await validateManualTransactions(
      req.actor,
      validateTransactionsSchema.parse(req.body)
    );
    return success(res, result, 'Hasil validasi transaksi tersedia');
  }
);

explorerRoutes.post(
  '/transactions/manual/commit',
  authorize('transactions.create'),
  async (req, res) => {
    const result = await createTransactions(
      req.actor,
      createTransactionsSchema.parse(req.body)
    );
    return success(
      res,
      result,
      `${result.inserted} transaksi ditambahkan, ${result.updated} ditimpa, ${result.skipped} dilewati`,
      201
    );
  }
);

explorerRoutes.get(
  '/transactions/:id/revisions',
  authorize('audit.view'),
  async (req, res) => {
    const result = await getTransactionRevisions(
      req.actor,
      reportIdSchema.parse(req.params.id),
      transactionHistoryQuerySchema.parse(req.query)
    );
    return res.json({
      success: true,
      message: 'Berhasil',
      data: result.rows,
      meta: { request_id: res.locals.requestId, ...result.pagination },
    });
  }
);

// Register before /transactions/:id so the fixed /transactions/trash path is not swallowed.
explorerRoutes.get(
  '/transactions/trash/list',
  authorize('transactions.restore'),
  async (req, res) => {
    const result = await getDeletedTransactions(
      req.actor,
      deletedTransactionsQuerySchema.parse(req.query)
    );
    return res.json({
      success: true,
      message: 'Berhasil',
      data: result.rows,
      meta: { request_id: res.locals.requestId, ...result.pagination },
    });
  }
);

explorerRoutes.post(
  '/transactions/:id/delete',
  authorize('transactions.delete'),
  async (req, res) => {
    const result = await changeTransactionDeletion(
        req.actor,
        reportIdSchema.parse(req.params.id),
        transactionTrashActionSchema.parse(req.body),
        'soft_delete'
      );
    return success(res, result, result.is_kasbon ? 'Kasbon dan transaksi dihapus' : 'Transaksi dipindahkan ke Trash');
  }
);

explorerRoutes.post(
  '/transactions/:id/restore',
  authorize('transactions.restore'),
  async (req, res) => {
    return success(
      res,
      await changeTransactionDeletion(
        req.actor,
        reportIdSchema.parse(req.params.id),
        transactionTrashActionSchema.parse(req.body),
        'restore'
      ),
      'Transaksi berhasil dipulihkan'
    );
  }
);
