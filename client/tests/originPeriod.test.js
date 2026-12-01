import assert from "node:assert/strict";
import test from "node:test";

import { findHiddenFilters } from "../src/features/explorer/helper/savedTransactionFilters.js";
import { readOriginPeriod, serializePeriodFilters, writeOriginPeriod } from "../src/features/home/helper/originPeriod.js";

test("period preferences are isolated by actor and origin and tolerate broken storage", () => {
  const map = new Map();
  const storage = { getItem: (key) => map.get(key), setItem: (key, value) => map.set(key, value) };
  writeOriginPeriod(storage, "u1", "A", { year: "2025", months: [3, 1, 3] });
  writeOriginPeriod(storage, "u1", "B", { year: "2024", months: [2] });
  assert.deepEqual(readOriginPeriod(storage, "u1", "A"), { year: "2025", months: [1, 3] });
  assert.deepEqual(readOriginPeriod(storage, "u1", "B"), { year: "2024", months: [2] });
  writeOriginPeriod(storage, "u1", "A", { year: "", months: [] });
  assert.deepEqual(readOriginPeriod(storage, "u1", "A"), { year: "", months: [] });
  assert.deepEqual(readOriginPeriod(storage, "u1", "B"), { year: "2024", months: [2] });
  assert.deepEqual(readOriginPeriod(storage, "u2", "A"), { year: "", months: [] });
  assert.deepEqual(readOriginPeriod({ getItem() { throw Error(); } }, "u1", "A"), { year: "", months: [] });
  map.set("kop-origin-period:u1:A", JSON.stringify({ year: "9999", months: [1] }));
  assert.deepEqual(readOriginPeriod(storage, "u1", "A"), { year: "", months: [] });
  map.set("kop-origin-period:u1:A", JSON.stringify({ year: "2025", months: [1, 13] }));
  assert.deepEqual(readOriginPeriod(storage, "u1", "A"), { year: "", months: [] });
});

test("locating a hidden transaction sends normalized month filters", async () => {
  assert.deepEqual(serializePeriodFilters({ year: "", months: [] }), {});
  const seen = [];
  const result = await findHiddenFilters({ months: [1, 3], q: "abc" }, {}, async (params) => {
    seen.push(params);
    return !params.months;
  });
  assert.deepEqual(seen[0], { months: "1,3" });
  assert.deepEqual(result.filters.months, []);
});
