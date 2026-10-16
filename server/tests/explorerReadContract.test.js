import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  formatDate,
  formatMoney,
  formatMonth,
  formatReport,
} from '../../client/src/features/explorer/helper/explorerFormat.js';

// These are dependency-free checks. Full HTTP/SQL checks need npm install and MySQL.
test('format money preserves decimal strings without floating-point rounding', () => {
  assert.equal(formatMoney('9007199254740993.25'), 'Rp9.007.199.254.740.993,25');
  assert.equal(formatMoney('-25000.00'), '−Rp25.000');
  assert.equal(formatMoney(null), '—');
});

test('business dates are displayed as dates, not shifted by local timezone', () => {
  assert.equal(formatDate('2026-04-10'), '10 Apr 2026');
  assert.equal(formatMonth(4), 'April');
  assert.equal(formatReport(4, 2026), 'April 2026');
});

test('Explorer read routes require explorer.view and management guard stays scoped', async () => {
  const explorerRoutes = await readFile(
    new URL('../src/features/explorer/explorer.routes.js', import.meta.url),
    'utf8'
  );
  const permissionRoutes = await readFile(
    new URL('../src/features/permissions/permissions.routes.js', import.meta.url),
    'utf8'
  );
  const explorerService = await readFile(
    new URL('../src/features/explorer/explorer.service.js', import.meta.url),
    'utf8'
  );
  assert.match(
    explorerRoutes,
    /explorerRoutes\.use\(authenticate, authorize\("explorer\.view"\)\)/
  );
  assert.match(permissionRoutes, /permissionRoutes\.use\(\["\/permissions", "\/users"\]/);
  assert.match(explorerService, /assertReportScope\(actor, filters\.report_id\)/);
  assert.match(explorerService, /scopeType === "report"/);
});
