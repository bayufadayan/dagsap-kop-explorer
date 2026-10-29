import assert from 'node:assert/strict';
import test from 'node:test';

import { readSource } from './helpers/readSource.js';

const load = (file) => readSource(new URL(`../src/${file}`, import.meta.url), 'utf8');

test('chart endpoint lives behind explorer.view and share audit', async () => {
  const routes = await load('features/explorer/explorer.routes.js');
  assert.match(
    routes,
    /explorerRoutes\.use\(authenticate, authorize\("explorer\.view"\)\)/
  );
  assert.match(routes, /event_type: "share\.read"/);
  assert.match(routes, /explorerRoutes\.get\("\/explorer\/chart"/);
  assert.match(routes, /chartQuerySchema\.parse\(req\.query\)/);
});

test('chart aggregation uses backend scoped WHERE with saved view intersection and excludes opening', async () => {
  const chart = await load('features/explorer/explorer.charts.js');
  const explorer = await load('features/explorer/explorer.service.js');
  assert.match(chart, /await buildTransactionWhere\(actor, filters\)/);
  assert.match(chart, /record_type: "transaction"/);
  assert.match(chart, /db\.transactions\.findAll\(/);
  assert.match(chart, /MAX_GROUPS \+ 1/);
  assert.match(chart, /CHART_TOO_MANY_GROUPS/);
  assert.doesNotMatch(chart, /getTransactions\(/);
  assert.match(explorer, /if \(fixed\) conditions\.push\(filterConditions\(fixed\)\)/);
  assert.match(explorer, /actor\.scopeType === "report"/);
});

test('chart dimension is whitelisted and does not accept raw SQL identifiers', async () => {
  const validation = await load('features/explorer/explorer.validation.js');
  const chart = await load('features/explorer/explorer.charts.js');
  assert.match(
    validation,
    /dimension: z\.enum\(\["month", "period", "department", "account"\]\)/
  );
  assert.match(validation, /\.strict\(\)/);
  assert.match(chart, /toDecimal\(debit - credit\)/);
});
