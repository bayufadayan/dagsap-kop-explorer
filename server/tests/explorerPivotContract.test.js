import assert from 'node:assert/strict';
import test from 'node:test';

import { readSource } from './helpers/readSource.js';
const load = (name) => readSource(new URL(`../src/${name}`, import.meta.url), 'utf8');

test('pivot endpoint requires authenticated explorer.view and is share-audited', async () => {
  const routes = await load('features/explorer/explorer.routes.js');
  assert.match(
    routes,
    /explorerRoutes\.use\(authenticate, authorize\("explorer\.view"\)\)/
  );
  assert.match(routes, /event_type: "share\.read"/);
  assert.match(routes, /explorerRoutes\.get\("\/explorer\/pivot"/);
  assert.match(routes, /pivotQuerySchema\.parse\(req\.query\)/);
});

test('pivot aggregation uses backend scoped WHERE over all rows and does not include opening balance', async () => {
  const pivot = await load('features/explorer/explorer.pivot.js');
  const explorer = await load('features/explorer/explorer.service.js');
  assert.match(pivot, /await buildTransactionWhere\(actor, filters\)/);
  assert.match(pivot, /record_type: "transaction"/);
  assert.match(pivot, /db\.transactions\.findAll\(/);
  assert.match(pivot, /limit: MAX_CELLS \+ 1/);
  assert.match(pivot, /PIVOT_TOO_MANY_CELLS/);
  assert.match(pivot, /PIVOT_TOO_WIDE/);
  assert.doesNotMatch(pivot, /getTransactions\(/);
  assert.match(explorer, /if \(fixed\) conditions\.push\(filterConditions\(fixed\)\)/);
  assert.match(explorer, /actor\.scopeType === "report"/);
});

test('pivot dimensions and saved views are whitelisted and prevent same row/column dimension', async () => {
  const explorer = await load('features/explorer/explorer.validation.js');
  const view = await load('features/views/views.validation.js');
  assert.match(explorer, /pivotQuerySchema = baseFiltersSchema\s*\.extend\(/);
  assert.match(explorer, /row_dimension !== value\.column_dimension/);
  assert.match(view, /"table", "chart", "pivot"/);
  assert.match(view, /pivot_row_dimension/);
  assert.match(view, /pivot_column_dimension/);
  assert.match(view, /pivot_metric/);
});
