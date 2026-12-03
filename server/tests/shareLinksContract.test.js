import assert from 'node:assert/strict';
import test from 'node:test';

import { readSource } from './helpers/readSource.js';

const load = (path) => readSource(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('Share management routes require login account and shares.manage', async () => {
  const code = await load('features/shares/shares.routes.js');
  assert.match(
    code,
    /sharesRoutes\.use\(authenticate, requireLoginAccount, authorize\("shares\.manage"\)\)/
  );
  for (const path of ['"/"', '"/:id/revoke"', '"/:id/rotate"', '"/:id/audit"'])
    assert(code.includes(path));
});

test('New share token is random, persisted as hash only and shown once', async () => {
  const code = await load('features/shares/shares.service.js');
  assert.match(code, /const token = randomToken\(\)/);
  assert.match(code, /token_hash: hashToken\(token\)/);
  assert.match(
    code,
    /return \{ \.\.\.\(await serializeLink\(link, transaction\)\), token \}/
  );
  assert.match(code, /const columns = \[/);
  assert.doesNotMatch(
    code.slice(
      code.indexOf('const columns ='),
      code.indexOf('async function permissionCodes')
    ),
    /token_hash/
  );
});

test('Share scope is tied to existing report and owned Saved View', async () => {
  const code = await load('features/shares/shares.service.js');
  assert.match(code, /owner_user_id: actor\.userId, deleted_at: null/);
  assert.match(code, /db\.reports\.findByPk\(input\.scope_report_id/);
  assert.match(code, /SHARE_VIEW_NOT_FOUND/);
  assert.match(code, /SHARE_REPORT_NOT_FOUND/);
});

test('Only implemented share permissions may be assigned; writes must expire', async () => {
  const code = await load('features/shares/shares.validation.js');
  assert.match(
    code,
    /SHAREABLE = \["explorer\.view", "explorer\.export", "imports\.create", "transactions\.edit"/
  );
  assert.match(code, /linkNeedsExpiry\(codes\)/);
  assert.match(code, /Date\.parse\(value\.expires_at\) <= Date\.now\(\)/);
  assert.match(code, /linkNeedsExpiry\(codes\) && value\.saved_view_id/);
  assert.match(code, /new Set\(codes\)\.size !== codes\.length/);
});

test('Revoke and token rotation revoke active share sessions atomically', async () => {
  const code = await load('features/shares/shares.service.js');
  assert.match(code, /export async function revokeShareLink/);
  assert.match(code, /export async function rotateShareLink/);
  assert.equal(
    (code.match(/db\.access_sessions\.update\(\{ revoked_at:/g) || []).length,
    2
  );
  assert.match(code, /share\.revoked/);
  assert.match(code, /share\.rotated/);
  assert.match(code, /sequelize\.transaction\(async/);
});

test('Share actor reloads live Saved View and denies access if it has been deleted', async () => {
  const code = await load('features/access/session.service.js');
  assert.match(code, /link\.saved_view_id/);
  assert.match(code, /if \(!view \|\| view\.deleted_at\) return null/);
  assert.match(code, /sharedView = \{ name: view\.name, view_config: view\.view_config \}/);
  assert.match(code, /isLinkUsable\(link, permissions\)/);
});

test('Shared view filter is server-side and intersected with query filters', async () => {
  const code = await load('features/explorer/explorer.service.js');
  assert.match(code, /if \(fixed\) conditions\.push\(filterConditions\(fixed\)\)/);
  assert.match(code, /\[Op\.and\]: conditions/);
  assert.match(
    code,
    /getTransaction\(actor, transactionId\)[\s\S]*buildTransactionWhere\(actor, \{\}\)/
  );
  assert.match(code, /if \(fixed\?\.year\)/);
  assert.match(code, /intersectReportMonths\(filters, fixed \|\| \{\}\)/);
});

test('Shared reading and redemptions append access audit records', async () => {
  const routes = await load('features/explorer/explorer.routes.js');
  const access = await load('features/access/access.routes.js');
  assert.match(routes, /event_type: "share\.read"/);
  assert.match(access, /event_type: "share\.redeemed"/);
  assert.match(routes, /actor_label_snapshot/);
});

test('Share transactions revision endpoint cannot bypass Saved View constraints', async () => {
  const code = await load('features/explorer/transactionEdit.service.js');
  assert.match(
    code,
    /await getTransaction\(actor, id\)/
  );
});

test('Read-only share cannot retrieve global master lists', async () => {
  const code = await load('features/masters/masters.routes.js');
  assert.match(code, /req\.actor\.accessType === "share"/);
  assert.match(code, /\["transactions\.create", "transactions\.edit", "imports\.create"\]/);
  assert.match(code, /Daftar master lengkap tidak tersedia untuk tautan baca/);
});

test('Link management audit returns only owned link logs, no token', async () => {
  const code = await load('features/shares/shares.service.js');
  assert.match(code, /where: \{ id, created_by_user_id: actor\.userId \}/);
  assert.match(
    code,
    /attributes: \["id", "event_type", "actor_label_snapshot", "reason", "created_at"\]/
  );
});
