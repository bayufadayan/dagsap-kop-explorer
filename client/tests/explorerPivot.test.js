import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
const load = (name) => readFile(new URL(`../src/${name}`, import.meta.url), "utf8");

test("pivot is a real mode with chart/table navigation and server queries", async () => {
  const home = await load("features/home/ExplorerHome.jsx");
  const api = await load("features/explorer/api/explorerApi.js");
  assert.match(home, /viewMode === "pivot"/);
  assert.match(home, /<ExplorerPivot\s/);
  assert.match(home, /enabled: canView && viewMode === "pivot"/);
  assert.match(
    home,
    /getExplorerPivot\(\{[\s\S]*?\.\.\.filterParams,[\s\S]*?row_dimension: pivotRowDimension,[\s\S]*?column_dimension: pivotColumnDimension,[\s\S]*?\}\)/,
  );
  assert.match(api, /api\.get\("\/explorer\/pivot"/);
});

test("pivot shows drilldown, subtotal, grand total, count and saved view config", async () => {
  const pivot = await load("features/pivot/components/ExplorerPivot.jsx");
  const panel = await load("features/views/components/SavedViewsPanel.jsx");
  const home = await load("features/home/ExplorerHome.jsx");
  assert.match(pivot, /onDrilldown/);
  assert.match(pivot, /row_totals/);
  assert.match(pivot, /column_totals/);
  assert.match(pivot, /grand_total/);
  assert.match(pivot, /value: "count"/);
  assert.match(panel, /pivot_row_dimension: pivotRowDimension/);
  assert.match(panel, /pivot_metric: pivotMetric/);
  assert.match(home, /setPivotRowDimension\(config\.pivot_row_dimension \|\| "date"\)/);
});
