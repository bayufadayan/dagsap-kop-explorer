import assert from "node:assert/strict";
import test from "node:test";

import {
  clearFilterGroup,
  DATA_FILTERS,
  PERIOD_FILTERS,
  validDateRange,
} from "../src/features/explorer/helper/filterState.js";
import { exploreTemporaryRows } from "../src/features/sandbox/helper/temporaryExplorer.js";

test("reset periode dan reset filter data tidak menghapus kelompok lain", () => {
  const filters = {
    year: "2026",
    month: "11",
    date_from: "2026-11-10",
    department_id: "div-a",
    account_id: "akun-a",
    q: "bensin",
  };
  const period = clearFilterGroup(filters, PERIOD_FILTERS);
  assert.equal(period.year, "");
  assert.equal(period.date_from, "");
  assert.equal(period.department_id, "div-a");
  assert.equal(period.q, "bensin");
  const data = clearFilterGroup(filters, DATA_FILTERS);
  assert.equal(data.department_id, "");
  assert.equal(data.account_id, "");
  assert.equal(data.date_from, "2026-11-10");
  assert.equal(data.month, "11");
});

test("rentang tanggal tidak valid ditolak dan rentang terbuka tetap valid", () => {
  assert.equal(validDateRange({ date_from: "2026-11-20", date_to: "2026-11-10" }), false);
  assert.equal(validDateRange({ date_from: "2026-11-10", date_to: "2026-11-10" }), true);
  assert.equal(validDateRange({ date_from: "", date_to: "2026-11-10" }), true);
});

test("filter periode, tanggal, dan divisi tetap diterapkan bersama", () => {
  const rows = [
    {
      row_number: 1,
      transaction_date: "2026-11-12",
      department_name: "Finance",
      record_type: "transaction",
      issues: [],
      debit: "10.00",
      credit: "0.00",
    },
    {
      row_number: 2,
      transaction_date: "2026-11-12",
      department_name: "Sales",
      record_type: "transaction",
      issues: [],
      debit: "10.00",
      credit: "0.00",
    },
    {
      row_number: 3,
      transaction_date: "2026-11-25",
      department_name: "Finance",
      record_type: "transaction",
      issues: [],
      debit: "10.00",
      credit: "0.00",
    },
  ];
  const result = exploreTemporaryRows(
    rows,
    {
      year: "2026",
      month: "11",
      date_from: "2026-11-10",
      date_to: "2026-11-20",
      department: "Finance",
      sort: "row",
    },
    1,
    20,
  );
  assert.deepEqual(
    result.filteredRows.map((row) => row.row_number),
    [1],
  );
});
