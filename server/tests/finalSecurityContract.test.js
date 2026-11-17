import assert from 'node:assert/strict';
import test from 'node:test';

import { readSource } from './helpers/readSource.js';

const load = (path) => readSource(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('API sends no-store before auth/session and data endpoints', async () => {
  const app = await load('app.js');
  const policy = app.search(
    /app\.use\("\/api\/v1", \(req, res, next\) => \{\s*res\.setHeader\("Cache-Control", "no-store"\);\s*next\(\);\s*\}\)/
  );
  assert(policy !== -1, 'API no-store middleware missing');
  assert(policy < app.indexOf('app.get("/api/v1/auth/csrf"'));
  assert(policy < app.indexOf('app.use("/api/v1", explorerRoutes)'));
});

test('shared Saved View also limits report list and report detail metadata', async () => {
  const source = await load('features/explorer/explorer.service.js');
  assert.match(source, /async function getSharedViewReportIds\(actor\)/);
  assert.match(source, /where: await buildTransactionWhere\(actor, \{\}\)/);
  assert.match(source, /attributes: \["report_id"\]/);
  const reports = source.slice(
    source.indexOf('export async function getReports'),
    source.indexOf('export async function getReport(')
  );
  assert.match(reports, /getSharedViewReportIds\(actor\)/);
  assert.match(reports, /!visibleReports\.has\(where\.id\)/);
  assert.match(reports, /where\.id = \{ \[Op\.in\]: \[\.\.\.visibleReports\] \}/);
  const detail = source.slice(
    source.indexOf('export async function getReport('),
    source.indexOf('export async function getTransactions')
  );
  assert.match(detail, /getSharedViewReportIds\(actor\)/);
  assert.match(detail, /!visibleReports\.has\(reportId\)/);
});

test('share links are revoked or rotated along with outstanding sessions', async () => {
  const source = await load('features/shares/shares.service.js');
  assert.match(source, /export async function revokeShareLink/);
  assert.match(source, /export async function rotateShareLink/);
  assert.equal(
    (source.match(/db\.access_sessions\.update\(\{ revoked_at: /g) || []).length,
    2
  );
});

test('server requires CSRF origin and double-submit token on writes', async () => {
  const source = await load('middlewares/csrfProtection.js');
  assert.match(source, /clientOrigins\.includes\(req\.get\("origin"\)\)/);
  assert.match(source, /req\.cookies\?\.kop_csrf/);
  assert.match(source, /req\.get\("x-csrf-token"\)/);
  assert.match(source, /timingSafeEqual/);
});

test('exports are gated and use the scoped transaction query', async () => {
  const routes = await load('features/explorer/explorer.routes.js');
  const exportService = await load('features/export/explorerExport.service.js');
  assert.match(routes, /get\("\/explorer\/export", authorize\("explorer\.export"\)/);
  assert.match(exportService, /collectExportRows\(actor, filters, getTransactions\)/);
  assert.match(routes, /event_type: "share\.read"/);
});

test('production forbids insecure session cookies or HTTP frontend origins', async () => {
  const env = await load('config/env.js');
  const session = await load('features/access/session.service.js');
  assert.match(env, /env\.NODE_ENV === "production"/);
  assert.match(env, /env\.SESSION_COOKIE_SECURE !== "true"/);
  const origins = await load('config/clientOrigins.js');
  assert.match(origins, /parsed\.protocol !== "https:"/);
  assert.match(session, /httpOnly: true/);
  assert.match(session, /hashToken\(access\)/);
  assert.match(session, /hashToken\(refresh\)/);
});
