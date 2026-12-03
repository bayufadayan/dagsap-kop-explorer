import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';

import { app } from '../src/app.js';
import { clientOrigins } from '../src/config/clientOrigins.js';
import { db, sequelize } from '../src/config/database.js';
import { commitImportSchema } from '../src/features/imports/imports.validation.js';

async function request(
  t,
  path,
  payload,
  { permissions = ['explorer.view', 'imports.create'], csrf = true } = {}
) {
  t.mock.method(sequelize, 'transaction', async (callback) =>
    callback({ LOCK: { UPDATE: 'UPDATE' } })
  );
  t.mock.method(db.access_sessions, 'findOne', async () =>
    permissions
      ? {
          id: 'session',
          access_type: 'user',
          user_id: 'owner',
          expires_at: new Date(Date.now() + 60000),
        }
      : null
  );
  t.mock.method(db.users, 'findByPk', async () => ({
    id: 'owner',
    is_active: true,
    origin_scope: null,
  }));
  t.mock.method(db.user_permissions, 'findAll', async () => []);
  t.mock.method(db.permissions, 'findAll', async () =>
    permissions.map((code) => ({ code }))
  );
  t.mock.method(db.import_batches, 'findByPk', async () => null);
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
  });
  await once(server, 'listening');
  const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: clientOrigins[0],
      cookie: 'kop_access=review; kop_csrf=review-token',
      ...(csrf ? { 'x-csrf-token': 'review-token' } : {}),
    },
    body: typeof payload === 'string' ? payload : JSON.stringify(payload),
  });
  return { status: response.status, body: await response.json() };
}

function commitPayload(count) {
  return commitImportSchema.parse({
    review_version: 1,
    approved_masters: { accounts: [], departments: [], pics: [], branches: [] },
    row_decisions: Array.from({ length: count }, () => ({
      row_id: randomUUID(),
      decision: 'skip',
    })),
  });
}

const commitPath = `/api/v1/imports/${randomUUID()}/commit`;

for (const count of [2000, 20000]) {
  test(`commit accepts ${count} schema-valid decisions and reaches the batch guard`, async (t) => {
    const payload = commitPayload(count);
    assert.ok(Buffer.byteLength(JSON.stringify(payload)) > 100 * 1024);
    const result = await request(t, commitPath, payload);
    assert.equal(result.status, 404, JSON.stringify(result.body));
    assert.equal(result.body.error.code, 'IMPORT_NOT_FOUND');
  });
}

test('oversized import JSON returns 413 instead of 500', async (t) => {
  const result = await request(t, commitPath, { data: 'x'.repeat(8 * 1024 * 1024) });
  assert.equal(result.status, 413);
  assert.equal(result.body.error.code, 'PAYLOAD_TOO_LARGE');
});

test('other JSON endpoints retain the 100 KB limit and return 413', async (t) => {
  const result = await request(t, '/api/v1/auth/login', { data: 'x'.repeat(110 * 1024) });
  assert.equal(result.status, 413);
  assert.equal(result.body.error.code, 'PAYLOAD_TOO_LARGE');
});

for (const [label, options, code, status] of [
  ['authentication', { permissions: null }, 'UNAUTHENTICATED', 401],
  ['permission', { permissions: ['explorer.view'] }, 'FORBIDDEN', 403],
  ['CSRF', { csrf: false }, 'CSRF_REQUIRED', 403],
]) {
  test(`larger commit requests still enforce ${label}`, async (t) => {
    const result = await request(t, commitPath, commitPayload(2000), options);
    assert.equal(result.status, status);
    assert.equal(result.body.error.code, code);
    assert.equal(db.import_batches.findByPk.mock.callCount(), 0);
  });
}

test('malformed commit JSON remains a 400 error', async (t) => {
  const result = await request(t, commitPath, '{invalid');
  assert.equal(result.status, 400);
  assert.equal(result.body.error.code, 'INVALID_JSON');
});

for (const count of [2000, 20000]) {
  test(`preview accepts ${count} decisions with the same payload limit as commit`, async (t) => {
    const result = await request(
      t,
      commitPath.replace('/commit', '/preview'),
      commitPayload(count)
    );
    assert.equal(result.status, 404);
    assert.equal(result.body.error.code, 'IMPORT_NOT_FOUND');
  });
}

test('oversized preview JSON also returns 413', async (t) => {
  const result = await request(t, commitPath.replace('/commit', '/preview'), {
    data: 'x'.repeat(8 * 1024 * 1024),
  });
  assert.equal(result.status, 413);
});
