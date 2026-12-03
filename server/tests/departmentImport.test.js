import assert from 'node:assert/strict';
import test from 'node:test';

import { inspectDepartmentRows } from '../src/features/masters/departmentImport.service.js';

test('department import rejects duplicate names in file and database', async () => {
  const rows = [{ row_number: 2, name: 'RPA' }, { row_number: 3, name: 'rpa' }, { row_number: 4, name: 'Kantor' }];
  const result = await inspectDepartmentRows(rows, async () => [{ normalized_name: 'kantor' }]);
  assert.deepEqual(result.issues.map((issue) => issue.row_number), [2, 3, 4]);
});

test('department import rejects aliases of existing masters', async () => {
  const result = await inspectDepartmentRows([{ row_number: 2, name: 'JKT' }], async () => [{ normalized_name: 'jakarta', aliases: ['JKT'] }]);
  assert.equal(result.issues[0].row_number, 2);
});
