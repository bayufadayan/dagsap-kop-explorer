import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = (path) => readFile(new URL(`../src/${path}`, import.meta.url), "utf8");

test("mode switch stays visible and uses the same viewMode state for saved views", async () => {
  const home = await source("features/home/ExplorerHome.jsx");
  assert.match(home, /className="kop-workspace-nav"/);
  for (const mode of ["table", "chart", "pivot"]) {
    assert.match(home, new RegExp(`aria-pressed=\\{viewMode === "${mode}"\\}`));
    assert.match(home, new RegExp(`onClick=\\{\\(\\) => setViewMode\\("${mode}"\\)\\}`));
  }
  assert.match(home, /<SavedViewsPanel[^>]*viewMode=\{viewMode\}/);
  assert.match(home, /className="kop-floating-toolbar"/);
});

test("filter count and table detail action have keyboard-readable labels", async () => {
  const filters = await source("features/explorer/components/ExplorerFilters.jsx");
  const table = await source("features/explorer/components/ExplorerTable.jsx");
  assert.match(filters, /activeFilterCount/);
  assert.match(filters, /filter aktif/);
  assert.match(table, /className="explorer-row-detail"/);
  assert.match(table, /aria-label=\{`Lihat detail/);
  assert.match(table, /event\.stopPropagation\(\)/);
  assert.match(table, /aria-sort=/);
});

test("mobile dock, visible amounts and reduced motion have style guards", async () => {
  const home = await source("features/home/ExplorerHome.css");
  const summary = await source("features/explorer/components/ExplorerSummary.css");
  const global = await source("styles/global.css");
  assert.match(home, /max-width:calc\(100vw - 24px\)/);
  assert.match(home, /overflow-x:auto/);
  assert.match(summary, /white-space:normal/);
  assert.match(global, /prefers-reduced-motion:reduce/);
  assert.match(global, /focus-visible/);
});
