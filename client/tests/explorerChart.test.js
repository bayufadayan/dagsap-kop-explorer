import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  chartBarWidth,
  chartCents,
  chartMax,
  chartMonthLabel,
} from "../src/features/charts/helper/chartNumbers.js";

const load = (path) => readFile(new URL(`../src/${path}`, import.meta.url), "utf8");

test("chart bars use exact decimal cents even beyond JS safe integer", () => {
  assert.equal(chartCents("9007199254740993.25"), 900719925474099325n);
  assert.equal(chartCents("-122000.00"), -12200000n);
  assert.equal(chartCents("0.01"), 1n);
  assert.equal(chartBarWidth("500.00", 100000n), 50);
  assert.equal(chartBarWidth("-500.00", 100000n), 50);
  assert.equal(chartBarWidth("0.00", 0n), 0);
  assert.equal(
    chartMax([{ total_debit: "1.00", total_credit: "9007199254740993.25" }], "compare"),
    900719925474099325n,
  );
});

test("monthly chart labels represent calendar month without timezone offset", () => {
  assert.equal(chartMonthLabel("2026-04"), "Apr 2026");
  assert.equal(chartMonthLabel("2026-13"), "2026-13");
});

test("chart queries use active Explorer filters and saved view stores chart mode", async () => {
  const home = await load("features/home/ExplorerHome.jsx");
  const panel = await load("features/views/components/SavedViewsPanel.jsx");
  assert.match(home, /getExplorerChart\(\{ \.\.\.filterParams, dimension: chartDimension \}\)/);
  assert.match(home, /enabled: canView && viewMode === "chart"/);
  assert.match(home, /setViewMode\(\["table", "chart", "pivot"\]\.includes\(config\.mode\)/);
  assert.match(home, /drillIntoChart/);
  assert.match(panel, /mode: viewMode/);
});
