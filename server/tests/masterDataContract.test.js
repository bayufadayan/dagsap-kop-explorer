import assert from 'node:assert/strict';
import test from 'node:test';

import {
  cleanMasterName,
  normalizeAccountCode,
  normalizeMasterName,
  snapshotMaster,
} from '../src/features/masters/masters.helper.js';
import { readSource } from './helpers/readSource.js';

async function source(path) {
  return readSource(new URL(path, import.meta.url), 'utf8');
}

test('names normalize whitespace, unicode and case for unique master keys', () => {
  assert.equal(normalizeMasterName('  Ririn  '), 'ririn');
  assert.equal(normalizeMasterName('RESEARCH    DEV'), 'research dev');
  assert.equal(cleanMasterName('  SALES   SUPPORT  '), 'SALES SUPPORT');
  assert.equal(normalizeAccountCode(' 6100-5001 '), '6100-5001');
  assert.equal(normalizeAccountCode(' ab/12 '), 'AB/12');
});

test('history snapshots exclude dynamic ORM relations and preserve version', () => {
  const record = {
    id: 'x',
    name: 'Sales',
    normalized_name: 'sales',
    is_active: 1,
    version: 4,
    department: { name: 'Test' },
  };
  assert.deepEqual(snapshotMaster('departments', record), {
    id: 'x',
    name: 'Sales',
    normalized_name: 'sales',
    is_active: true,
    version: 4,
  });
  assert.equal(
    snapshotMaster('accounts', {
      id: 'x',
      code: '0',
      name: 'Saldo Awal',
      is_active: false,
      version: 1,
    }).is_active,
    false
  );
});

test('master routes enforce proper permissions and do not expose delete endpoints', async () => {
  const routes = await source('../src/features/masters/masters.routes.js');
  assert.match(routes, /mastersRoutes\.use\(authenticate\)/);
  assert.match(routes, /authorize\("masters\.manage"\)/);
  assert.match(routes, /authorize\("audit\.view"\)/);
  assert.doesNotMatch(routes, /mastersRoutes\.delete\(/);
});

test('writes use SQL transactions, optimistic locks and append-only master revisions', async () => {
  const service = await source('../src/features/masters/masters.service.js');
  assert.match(service, /sequelize\.transaction\(/);
  assert.match(service, /transaction\.LOCK\.UPDATE/);
  assert.match(service, /MASTER_VERSION_CONFLICT/);
  assert.match(service, /db\.master_revisions\.create\(/);
  assert.match(service, /MASTER_DUPLICATE/);
  assert.doesNotMatch(service, /\.destroy\(/);
});

test('master write routes are registered in main Express app', async () => {
  const app = await source('../src/app.js');
  assert.match(app, /app\.use\("\/api\/v1\/masters", mastersRoutes\)/);
});
