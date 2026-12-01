import assert from 'node:assert/strict';
import test from 'node:test';

import { inspectCoaRows } from '../src/features/masters/coaImport.service.js';

test('rejects duplicate codes inside the file with their actual row numbers', async () => {
  const result = await inspectCoaRows([
    { row_number: 2, code: 'aa', name: 'A' },
    { row_number: 7, code: 'AA', name: 'B' },
  ], async () => []);
  assert.deepEqual(result.issues.map((item) => item.row_number), [2, 7]);
  assert(result.issues.every((item) => item.message.includes('duplikat')));
});

test('recognizes accent variants as duplicate account numbers', async () => {
  const result = await inspectCoaRows([{ row_number: 2, code: 'E', name: 'A' }, { row_number: 3, code: 'É', name: 'B' }], async () => []);
  assert.deepEqual(result.issues.map((item) => item.row_number), [2, 3]);
});

test('validates code length after unicode normalization', async () => {
  const result = await inspectCoaRows([{ row_number: 2, code: 'ß'.repeat(40), name: 'Kas' }], async () => []);
  assert.equal(result.issues[0].row_number, 2);
});

test('validates account name length after unicode normalization', async () => {
  const result = await inspectCoaRows([{ row_number: 2, code: '123', name: 'ﬃ'.repeat(70) }], async () => []);
  assert.equal(result.issues[0].row_number, 2);
});

test('reports existing account and malformed values; leaves valid codes normalized', async () => {
  const result = await inspectCoaRows([
    { row_number: 2, code: ' 100 ', name: ' Kas ', type: 'Kas/Bank', dr_cr: 'Dr', notes: '' },
    { row_number: 3, code: '101', name: '' },
  ], async () => [{ code: '100' }]);
  assert(result.issues.some((issue) => issue.row_number === 2 && issue.message.includes('sudah ada')));
  assert(result.issues.some((issue) => issue.row_number === 3));
  assert.equal(result.rows[0].code, '100');
});
