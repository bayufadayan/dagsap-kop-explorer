import { randomUUID } from 'node:crypto';

import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';

import { clientOrigins } from './config/clientOrigins.js';
import { sequelize } from './config/database.js';
import { accessRoutes } from './features/access/access.routes.js';
import { authRoutes } from './features/auth/auth.routes.js';
import { explorerRoutes } from './features/explorer/explorer.routes.js';
import { transactionResetRoutes } from './features/explorer/transactionReset.routes.js';
import { importsRoutes } from './features/imports/imports.routes.js';
import { mastersRoutes } from './features/masters/masters.routes.js';
import { permissionRoutes } from './features/permissions/permissions.routes.js';
import { sharesRoutes } from './features/shares/shares.routes.js';
import { viewsRoutes } from './features/views/views.routes.js';
import { enforceCsrf, issueCsrf } from './middlewares/csrfProtection.js';
import { errorHandler } from './middlewares/errorHandler.js';

export const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: clientOrigins, credentials: true }));
app.post('/api/v1/imports/:id/commit', express.json({ limit: '8mb' }));
app.post('/api/v1/imports/:id/preview', express.json({ limit: '8mb' }));
app.post('/api/v1/masters/accounts/import/preview', express.json({ limit: '4mb' }));
app.post('/api/v1/masters/accounts/import/commit', express.json({ limit: '4mb' }));
app.post('/api/v1/masters/depo-cabang/import/preview', express.json({ limit: '4mb' }));
app.post('/api/v1/masters/depo-cabang/import/commit', express.json({ limit: '4mb' }));
app.post('/api/v1/masters/departments/import/preview', express.json({ limit: '4mb' }));
app.post('/api/v1/masters/departments/import/commit', express.json({ limit: '4mb' }));
app.post('/api/v1/masters/kop-origins/import/preview', express.json({ limit: '4mb' }));
app.post('/api/v1/masters/kop-origins/import/commit', express.json({ limit: '4mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use((req, res, next) => {
  res.locals.requestId = randomUUID();
  res.setHeader('X-Request-ID', res.locals.requestId);
  next();
});
// Financial data, session responses, and share metadata must never be stored in browser/proxy caches.
app.use('/api/v1', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.get('/api/v1/health/live', (req, res) =>
  res.json({ success: true, message: 'Server berjalan' })
);
app.get('/api/v1/health', async (req, res) => {
  try {
    await sequelize.authenticate();
    return res.json({ success: true, message: 'Database terhubung' });
  } catch {
    return res.status(503).json({ success: false, message: 'Database belum siap' });
  }
});
app.get('/api/v1/auth/csrf', issueCsrf);
app.use('/api/v1', enforceCsrf);
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});
app.use('/api/v1/auth/login', loginLimiter);
app.use('/api/v1/auth/unlock', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
}));
app.use('/api/v1/access/redeem', loginLimiter);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/access', accessRoutes);
app.use('/api/v1', permissionRoutes);
app.use('/api/v1', transactionResetRoutes);
app.use('/api/v1', explorerRoutes);
app.use('/api/v1/masters', mastersRoutes);
app.use('/api/v1/imports', importsRoutes);
app.use('/api/v1/views', viewsRoutes);
app.use('/api/v1/shares', sharesRoutes);
app.use((req, res) =>
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan' },
  })
);
app.use(errorHandler);
