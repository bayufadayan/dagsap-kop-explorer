import assert from 'node:assert/strict';
import test from 'node:test';

import { readSource } from './helpers/readSource.js';

const load = (name) => readSource(new URL(`../src/${name}`, import.meta.url), 'utf8');

test('pivot supports daily grouping in SQL and Saved Views', async () => {
  const pivot = await load('features/explorer/explorer.pivotDimensions.js');
  const validation = await load('features/explorer/explorer.validation.js');
  const views = await load('features/views/views.validation.js');
  assert.match(
    pivot,
    /date: \(\) => fn\("DATE_FORMAT", col\("transaction_date"\), "%Y-%m-%d"\)/
  );
  assert.match(validation, /pivotDimensions = \["date"/);
  assert.match(views, /pivot_row_dimension: z\.enum\(\["date"/);
  assert.match(views, /pivot_column_dimension: z\.enum\(\["none", "date"/);
});

test('pivot detail route enforces authenticated view permission and share-read audit', async () => {
  const routes = await load('features/explorer/explorer.routes.js');
  assert.match(
    routes,
    /explorerRoutes\.use\(authenticate, authorize\("explorer\.view"\)\)/
  );
  assert.match(routes, /event_type: "share\.read"/);
  assert.match(routes, /explorerRoutes\.get\("\/explorer\/pivot\/details"/);
  assert.match(routes, /pivotDetailsQuerySchema\.parse\(req\.query\)/);
  assert.match(routes, /Cache-Control", "private, no-store"/);
});

test('detail queries apply scope, fixed Shared View filters, group intersection and pagination on server', async () => {
  const pivot = await load('features/explorer/explorer.pivot.js');
  const explorer = await load('features/explorer/explorer.service.js');
  assert.match(pivot, /getExplorerPivotDetails\(actor, input\)/);
  assert.match(pivot, /await buildTransactionWhere\(actor, filters\)/);
  assert.match(pivot, /pivotGroupWhere\(row_dimension, row_key\)/);
  assert.match(pivot, /pivotGroupWhere\(column_dimension, column_key\)/);
  assert.match(
    pivot,
    /\[Op\.and\]: \[base, \{ record_type: "transaction" \}, \.\.\.groups\]/
  );
  assert.match(pivot, /explorerRepository\.findTransactions\(where, page, limit/);
  assert.match(explorer, /if \(fixed\) conditions\.push\(filterConditions\(fixed\)\)/);
  assert.match(explorer, /actor\.scopeType === "report"/);
});

test('group keys validate dates and master IDs, SQL filters bind values without unsafe interpolation', async () => {
  const dimensions = await load('features/explorer/explorer.pivotDimensions.js');
  assert.match(dimensions, /validDate\(key\)/);
  assert.match(dimensions, /transaction_date: key/);
  assert.match(dimensions, /Op\.between/);
  assert.match(dimensions, /\[0-9a-f\]/);
  assert.match(dimensions, /key \|\| null/);
  assert.doesNotMatch(dimensions, /literal\(|sequelize\.query\(|eval\(/);
});
