import { Router } from 'express';

import { authenticate, requireLoginAccount } from '../../middlewares/authenticate.js';
import { success } from '../../shared/http.js';
import {
  executeTransactionReset,
  getTransactionResetAudit,
  getTransactionResetOptions,
  previewTransactionReset,
} from './transactionReset.service.js';
import { resetAuditQuerySchema } from './transactionReset.validation.js';

export const transactionResetRoutes = Router();
transactionResetRoutes.use('/transactions/reset', authenticate, requireLoginAccount);
transactionResetRoutes.post('/transactions/reset/preview', async (req, res) =>
  success(res, await previewTransactionReset(req.actor, req.body))
);
transactionResetRoutes.get('/transactions/reset/options', async (req, res) =>
  success(res, await getTransactionResetOptions(req.actor))
);
transactionResetRoutes.post('/transactions/reset/execute', async (req, res) =>
  success(res, await executeTransactionReset(req.actor, req.body, res.locals.requestId))
);
transactionResetRoutes.get('/transactions/reset/audit', async (req, res) =>
  success(
    res,
    await getTransactionResetAudit(req.actor, resetAuditQuerySchema.parse(req.query))
  )
);
