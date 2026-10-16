import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const load = (name) => readFile(new URL(`../src/${name}`, import.meta.url), "utf8");

test("Pivot defaults to daily view and requests inline scoped details", async () => {
  const home = await load("features/home/ExplorerHome.jsx");
  const pivot = await load("features/pivot/components/ExplorerPivot.jsx");
  const detail = await load("features/pivot/components/ExplorerPivotDetails.jsx");
  const api = await load("features/explorer/api/explorerApi.js");
  assert.match(home, /useState\("date"\)/);
  assert.match(home, /<ExplorerPivot[\s\S]*?filters=\{filterParams\}/);
  assert.match(pivot, /value: "date", label: "Tanggal transaksi"/);
  assert.match(pivot, /<ExplorerPivotDetails/);
  assert.match(detail, /getExplorerPivotDetails\(params\)/);
  assert.match(detail, /row_dimension: rowDimension/);
  assert.match(detail, /column_dimension: columnDimension/);
  assert.match(api, /api\.get\("\/explorer\/pivot\/details"/);
});

test("Inline detail explains transactions, with pagination and return-to-table action", async () => {
  const pivot = await load("features/pivot/components/ExplorerPivot.jsx");
  const detail = await load("features/pivot/components/ExplorerPivotDetails.jsx");
  assert.match(pivot, /aria-expanded=/);
  assert.match(pivot, /colSpan=\{columns\.length \+ 2\}/);
  assert.match(pivot, /combinedDrilldown/);
  assert.match(detail, /item\.description/);
  assert.match(detail, /item\.pic_name/);
  assert.match(detail, /item\.department/);
  assert.match(detail, /item\.account/);
  assert.match(detail, /item\.reference_no/);
  assert.match(detail, /formatMoney\(item\.credit\)/);
  assert.match(detail, /Halaman rincian berikutnya/);
  assert.match(detail, /Lihat di Tabel/);
});
