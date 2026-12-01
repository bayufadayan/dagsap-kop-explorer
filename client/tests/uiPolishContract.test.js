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
  assert.match(home, /<ExplorerCommandBar/);
  const commandBar = await source("features/home/ExplorerCommandBar.jsx");
  assert.match(commandBar, /className="kop-command-bar"/);
  assert.match(commandBar, />Periksa Excel</);
});

test("filter count and table detail action have keyboard-readable labels", async () => {
  const filters = await source("features/explorer/components/ExplorerFilters.jsx");
  const table = await source("features/explorer/components/ExplorerTransactionGrid.jsx");
  const header = await source("features/explorer/components/ExplorerGridHeader.jsx");
  assert.match(filters, /activeFilterCount/);
  assert.match(filters, /filter aktif/);
  assert.match(table, /className="explorer-row-detail"/);
  assert.match(table, /aria-label=\{`Lihat detail/);
  assert.match(header, /aria-label=\{`Urutkan/);
});

test("responsive command bar, visible amounts and reduced motion have style guards", async () => {
  const commandBar = await source("features/home/ExplorerCommandBar.css");
  const summary = await source("features/explorer/components/ExplorerSummary.css");
  const global = await source("styles/global.css");
  assert.match(commandBar, /overflow-x:\s*auto/);
  assert.match(commandBar, /min-height:\s*44px/);
  assert.match(summary, /overflow-wrap:\s*anywhere/);
  assert.match(summary, /font-variant-numeric:\s*tabular-nums/);
  assert.match(global, /prefers-reduced-motion:\s*reduce/);
  assert.match(global, /focus-visible/);
});

test("floating tools become a navbar only after scrolling", async () => {
  const toolbar = await source("features/home/FloatingToolbar.jsx");
  const styles = await source("features/home/FloatingToolbar.css");
  const header = toolbar.match(/<header\s+className=\{`floating-workspace-header[\s\S]*?`\}\s*>([\s\S]*?)<\/header>/);

  assert.ok(header, "toolbar and account should share a header wrapper");
  assert.match(toolbar, /window\.scrollY\s*>\s*24/);
  assert.match(header[1], /<nav[\s\S]*className=\{`floating-toolbar/);
  assert.match(header[1], /className=\{`floating-account-wrap/);
  assert.match(header[1], /scrolled && !workspaceTitle &&\s*\(\s*<span className="floating-toolbar-brand">KOP Explorer<\/span>/);
  assert.match(styles, /\.floating-workspace-header\s*\{[^}]*position:\s*fixed/s);
  assert.match(styles, /\.floating-toolbar\s*\{[^}]*pointer-events:\s*auto/s);
  assert.match(styles, /\.floating-account-wrap\s*\{[^}]*pointer-events:\s*auto/s);
  assert.match(styles, /\.floating-workspace-header\.is-scrolled\s*\{[^}]*background:\s*var\(--kop-paper\)/s);
  assert.match(styles, /\.floating-workspace-header\.is-scrolled \.floating-toolbar\s*\{[^}]*position:\s*relative/s);
});
