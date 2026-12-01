import assert from 'node:assert/strict';
import test from 'node:test';

import * as XLSX from 'xlsx';

import { parseDepartmentWorkbook } from '../src/features/masters/helper/departmentImport.js';

test('department import keeps formatted FINA codes and rejects formulas', () => {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([['fina_department_code', 'department_name', 'fina_parent_department_code', 'parent_department_name'], [10, 'RPA', 0, 'Pusat']]);
  sheet.A2.z = '0000';
  XLSX.utils.book_append_sheet(workbook, sheet, 'Departemen');
  const rows = parseDepartmentWorkbook(workbook, XLSX);
  assert.equal(rows[0].fina_department_code, '0010');
  assert.equal(rows[0].fina_parent_department_code, '0');
  sheet.A2.f = '5+5';
  assert.throws(() => parseDepartmentWorkbook(workbook, XLSX), /Rumus/);
});
