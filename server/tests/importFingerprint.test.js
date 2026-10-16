import assert from 'node:assert/strict';
import test from 'node:test';

import {
  classifyImportRow,
  transactionFingerprint,
} from '../src/features/imports/imports.fingerprint.js';

function row(overrides = {}) {
  return {
    row_number: 5,
    record_type: 'transaction',
    transaction_date: '2026-04-10',
    period: 'I',
    pic_name: 'Ririn',
    department_id: '23d47b8a-c133-442e-831c-93ee4c5b9070',
    account_code: '6100-5001',
    description: 'Beli amplop',
    reference_no: 'ABC-1',
    debit: '0.00',
    credit: '46000.00',
    issues: [],
    ...overrides,
  };
}
function fingerprinted(data) {
  return {
    ...data,
    exact_fingerprint: transactionFingerprint(data, 2026, 4),
    revision_fingerprint: transactionFingerprint(data, 2026, 4, true),
  };
}

test('fingerprint stays stable on normalization, changes on period, date or amount', () => {
  const original = row();
  assert.equal(
    transactionFingerprint(original, 2026, 4),
    transactionFingerprint(
      row({ pic_name: 'RIRIN ', description: '  BELI  AMPLOP ' }),
      2026,
      4
    )
  );
  assert.notEqual(
    transactionFingerprint(original, 2026, 4),
    transactionFingerprint(row({ period: 'II' }), 2026, 4)
  );
  assert.notEqual(
    transactionFingerprint(original, 2026, 4),
    transactionFingerprint(row({ transaction_date: '2026-04-22' }), 2026, 4)
  );
  assert.equal(
    transactionFingerprint(original, 2026, 4, true),
    transactionFingerprint(row({ period: 'II', credit: '48000.00' }), 2026, 4, true)
  );
});

test('same content in one file flagged as duplicate, different date defaults new', () => {
  const first = fingerprinted(row());
  const second = fingerprinted(row({ row_number: 6 }));
  const seen = new Map();
  assert.equal(classifyImportRow(first, [], [], seen).match_status, 'new');
  assert.equal(classifyImportRow(second, [], [], seen).match_status, 'exact_duplicate');
  const changed = fingerprinted(row({ row_number: 7, transaction_date: '2026-04-22' }));
  assert.equal(
    classifyImportRow(changed, [{ id: 'tx1', ...first }], [], new Map()).match_status,
    'new'
  );
});

test('same date different period, amount, and historical match are distinguished', () => {
  const before = fingerprinted(row());
  const current = { id: 'tx-1', version: 2, ...before };
  assert.equal(
    classifyImportRow(fingerprinted(row({ period: 'II' })), [current]).match_status,
    'period_candidate'
  );
  assert.equal(
    classifyImportRow(fingerprinted(row({ credit: '47000.00' })), [current]).match_status,
    'amount_candidate'
  );
  assert.equal(
    classifyImportRow(fingerprinted(row({ period: 'II', credit: '47000.00' })), [current])
      .match_status,
    'ambiguous'
  );
  assert.equal(
    classifyImportRow(
      before,
      [],
      [{ transaction_id: 'tx-1', new_fingerprint: before.exact_fingerprint }]
    ).match_status,
    'historical_match'
  );
});

test('ambiguous matches never silently choose a transaction', () => {
  const first = fingerprinted(row());
  const matching = [
    { id: 'tx1', ...first },
    { id: 'tx2', ...first },
  ];
  const result = classifyImportRow(first, matching);
  assert.equal(result.match_status, 'ambiguous');
  assert.equal(result.matched_transaction_id, null);
});
