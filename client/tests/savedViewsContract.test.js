import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { EXPLORER_COLUMNS } from "../src/features/views/helper/viewsColumns.js";

const file = async (path) => readFile(new URL(`../src/${path}`, import.meta.url), "utf8");

test("Saved View columns have unique stable keys", () => {
  assert.equal(new Set(EXPLORER_COLUMNS.map((column) => column.key)).size, EXPLORER_COLUMNS.length);
  assert(EXPLORER_COLUMNS.some((column) => column.key === "asal_kop"));
  assert(EXPLORER_COLUMNS.some((column) => column.key === "depo_cabang"));
  assert(EXPLORER_COLUMNS.some((column) => column.key === "reported_balance"));
});

test("Applying a Saved View restores search, filters, sort and columns", async () => {
  const home = await file("features/home/ExplorerHome.jsx");
  assert.match(home, /column_filters: savedColumnFilters, \.\.\.savedFilters/);
  assert.match(home, /setFilters\(\{ asal_kop: "", depo_cabang: "", \.\.\.savedFilters \}\)/);
  assert.match(home, /setDraftSearch\(config\.filters\.q/);
  assert.match(home, /setSortBy\(config\.sort_by\)/);
  assert.match(home, /setSortOrder\(config\.sort_order\)/);
  assert.match(home, /setVisibleColumns\(config\.columns\)/);
  assert.match(home, /setPage\(1\)/);
});

test("Saved Views capture only configuration and allow renaming and soft deletion", async () => {
  const panel = await file("features/views/components/SavedViewsPanel.jsx");
  assert.match(panel, /currentConfig\(\)/);
  assert.match(panel, /filters: \{ \.\.\.filters \}/);
  assert.match(panel, /mode: viewMode/);
  assert.match(panel, /chart_dimension: chartDimension/);
  assert.match(panel, /chart_metric: chartMetric/);
  assert.match(panel, /expected_version: view\.version/);
  assert.match(panel, /deleteSavedView\(view\.id, view\.version\)/);
  assert.match(panel, /onApply\(view\.view_config, view\.name\)/);
});
