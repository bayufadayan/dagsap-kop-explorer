import assert from 'node:assert/strict';
import test from 'node:test';

import { readSource } from './helpers/readSource.js';
const load = (path) => readSource(new URL(path, import.meta.url), 'utf8');

test('staged backend import is authenticated and permission protected', async () => {
  const app = await load('../src/app.js');
  const routes = await load('../src/features/imports/imports.routes.js');
  assert.match(app, /app\.use\("\/api\/v1\/imports", importsRoutes\)/);
  assert.match(routes, /importsRoutes\.use\(authenticate\)/);
  assert.match(routes, /authorize\("imports\.create"\)/);
  assert.match(routes, /receiveFile/);
  assert.match(
    routes,
    /importsRoutes\.post\("\/:id\/commit", authorize\("imports\.create"\)/
  );
});

test('staging uses DB transaction, no real transaction mutations', async () => {
  const source = await load('../src/features/imports/imports.service.js');
  assert.match(source, /sequelize\.transaction/);
  assert.match(source, /db\.import_batches\.create/);
  assert.match(source, /db\.import_rows\.bulkCreate/);
  assert.doesNotMatch(source, /db\.transactions\.(create|update|destroy|bulkCreate)/);
});
