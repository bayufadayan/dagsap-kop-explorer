import assert from "node:assert/strict";
import test from "node:test";

import { getOriginScrollState } from "../src/features/home/helper/originTabsScroll.js";

test("origin navigation follows overflow and both scroll boundaries", () => {
  assert.deepEqual(getOriginScrollState(500, 500, 0), { overflow: false, canLeft: false, canRight: false });
  assert.deepEqual(getOriginScrollState(1000, 500, 0), { overflow: true, canLeft: false, canRight: true });
  assert.deepEqual(getOriginScrollState(1000, 500, 250), { overflow: true, canLeft: true, canRight: true });
  assert.deepEqual(getOriginScrollState(1000, 500, 499.5), { overflow: true, canLeft: true, canRight: false });
});
