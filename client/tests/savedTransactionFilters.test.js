import assert from "node:assert/strict";
import test from "node:test";

import { findHiddenFilters } from "../src/features/explorer/helper/savedTransactionFilters.js";

test("only filters hiding the saved transaction are removed", async () => {
  const filters = { year: "2026", q: "unrelated", month: "11" };
  const columns = { description: "missing", period: "November" };
  const matches = async (params) => !params.q && !params.column_filters?.includes("missing");
  const result = await findHiddenFilters(filters, columns, matches);
  assert.deepEqual(result.filters, { year: "2026", q: "", month: "11" });
  assert.deepEqual(result.columns, { period: "November" });
  assert.deepEqual(result.removed, ["q", "kolom description"]);
  assert.equal(filters.q, "unrelated");
});
