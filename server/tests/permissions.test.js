import assert from 'node:assert/strict';
import test from 'node:test';

import { ADMIN_ONLY, linkNeedsExpiry,PERMISSIONS } from '../src/shared/permissions.js';

test('permission catalog has unique codes and no roles', () => {
  const codes = PERMISSIONS.map(([code]) => code);
  assert.equal(new Set(codes).size, codes.length);
  assert(codes.includes('imports.validation.override'));
  assert(codes.includes('users.permissions.manage'));
  assert(!codes.includes('admin'));
});

test('write links must expire and administrative permissions cannot be shared', () => {
  assert(!linkNeedsExpiry(['explorer.view', 'explorer.sandbox']));
  assert(linkNeedsExpiry(['explorer.view', 'imports.create']));
  assert(linkNeedsExpiry(['explorer.view', 'transactions.overwrite']));
  assert(ADMIN_ONLY.has('shares.manage'));
  assert(ADMIN_ONLY.has('users.permissions.manage'));
});
