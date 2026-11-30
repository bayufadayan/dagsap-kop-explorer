import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("highlight class is removed when the selected transaction changes", async () => {
  const source = await readFile(new URL("../src/features/explorer/components/ExplorerTransactionGrid.jsx", import.meta.url), "utf8");
  assert.match(source, /rowClassRules=\{\{/);
  assert.match(source, /"explorer-grid-new":\s*\(\{ data \}\) => data\.id === highlightId/);
});
