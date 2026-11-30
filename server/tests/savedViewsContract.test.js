import assert from 'node:assert/strict';
import test from 'node:test';

import { savedViewConfigSchema } from '../src/features/views/views.validation.js';
import { readSource } from './helpers/readSource.js';

const source = async (file) =>
  readSource(new URL(`../src/${file}`, import.meta.url), 'utf8');

test('Saved Views route requires a login account and views.manage permission', async () => {
  const routes = await source('features/views/views.routes.js');
  const app = await source('app.js');
  assert.match(app, /app\.use\("\/api\/v1\/views", viewsRoutes\)/);
  assert.match(
    routes,
    /viewsRoutes\.use\(authenticate, requireLoginAccount, authorize\("views\.manage"\)\)/
  );
  assert.match(routes, /viewsRoutes\.get\("\/"/);
  assert.match(routes, /viewsRoutes\.get\("\/:id"/);
  assert.match(routes, /viewsRoutes\.post\("\/"/);
  assert.match(routes, /viewsRoutes\.patch\("\/:id"/);
  assert.match(routes, /viewsRoutes\.post\("\/:id\/delete"/);
});

test('Saved Views only return the owner records and soft-deleted views are hidden', async () => {
  const service = await source('features/views/views.service.js');
  assert.match(service, /owner_user_id: actor\.userId, deleted_at: null/g);
  assert.match(
    service,
    /record\.update\(\{ deleted_at: now, version: record\.version \+ 1/
  );
  assert.doesNotMatch(service, /\.destroy\(/);
  assert.doesNotMatch(service, /truncate/);
});

test('Saved Views updates and deletes have optimistic version locking', async () => {
  const service = await source('features/views/views.service.js');
  const validation = await source('features/views/views.validation.js');
  assert.match(service, /lock: transaction\.LOCK\.UPDATE/g);
  assert.match(service, /record\.version !== input\.expected_version/);
  assert.match(service, /record\.version !== expectedVersion/);
  assert.match(validation, /expected_version: z\.number\(\)\.int\(\)\.min\(1\)/g);
  assert.match(service, /sequelize\.transaction\(/g);
});

test('Only known filters, sort fields, columns and view modes are accepted', async () => {
  const validation = await source('features/views/views.validation.js');
  assert.match(validation, /filters: filtersSchema/);
  assert.match(validation, /columns: z\s*\.array\(z\.enum\(VIEW_COLUMNS\)\)/);
  assert.match(validation, /new Set\(items\)\.size === items\.length/);
  assert.match(validation, /mode: z\.enum\(\["table", "chart", "pivot"\]\)/);
  assert.match(validation, /chart_dimension: z\.enum/);
  assert.match(validation, /chart_metric: z\.enum/);
  assert.match(validation, /\.strict\(\)/);
  assert.match(validation, /date_from.*date_to/);
});

test('Saved Views store configuration, not transaction data', async () => {
  const service = await source('features/views/views.service.js');
  const model = await source('database/models/saved_views.model.js');
  assert.match(service, /\.saved_views\.create/);
  assert.match(model, /view_config/);
  assert.doesNotMatch(service, /db\.transactions/);
  assert.doesNotMatch(service, /import_batches/);
});

test('Saved Views accept both balance display columns and keep existing Excel balance views valid', () => {
  const config = {
    filters: {
      year: '', month: '', period: '', department_id: '', account_id: '',
      date_from: '', date_to: '', record_type: '', q: '',
    },
    sort_by: 'transaction_date',
    sort_order: 'asc',
    mode: 'table',
    show_advanced: false,
  };

  const oldColumns = ['description', 'reported_balance'];
  const newColumns = [...oldColumns, 'running_balance'];
  assert.deepEqual(savedViewConfigSchema.parse({ ...config, columns: oldColumns }).columns, oldColumns);
  assert.deepEqual(savedViewConfigSchema.parse({ ...config, columns: newColumns }).columns, newColumns);
  assert.equal(savedViewConfigSchema.safeParse({
    ...config, columns: newColumns, sort_by: 'running_balance',
  }).success, false);
});
