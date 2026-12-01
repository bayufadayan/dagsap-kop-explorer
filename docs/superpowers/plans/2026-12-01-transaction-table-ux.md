# Transaction Table UX Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the KOP transaction table compact, readable, collapsible, and useful while scrolling.

**Architecture:** Keep the existing controlled global search and filters. Add expanded/compact presentation state to `ExplorerTable`, sticky toolbar and AG Grid headings below the workspace navbar, and one-cell-at-a-time inline text expansion using AG Grid row-height APIs.

**Tech Stack:** React, AG Grid Community, Bootstrap, feature-local CSS.

**Spec:** `docs/superpowers/specs/2026-12-01-transaction-table-ux-design.md`

## Global Constraints

- Preserve search draft/apply behavior, saved views, chart/pivot search, column filters, sorting, permissions, row actions, and insertion behavior.
- Preserve the current column order/configuration, data, and backend API; add no dependency.
- Keep the table visually flat, compact, and readable with the spec's exact palette, sizes, and sticky offsets.
- Collapse affects the toolbar only; never hide the data rows.

## Review Focus

- Navbar changes to 60 px at narrow widths; both sticky levels must remain directly underneath it.
- Header wrapping and compact mode must keep controls reachable at mobile widths.
- Long descriptions and running-balance explanations must fully fit when expanded, including after column resize.
- Changing rows, pages, filters, or hiding the expanded column must not leave a stale tall row.
- Double-click and Enter expansion must ignore the detail button and must never expand more than one cell.

---

### Task 1: Add expanded and compact table toolbar layouts

**Files:**
- Modify: `client/src/features/explorer/components/ExplorerTable.jsx`
- Modify: `client/src/features/explorer/components/ExplorerTable.css`
- Modify: `client/src/features/explorer/components/ExplorerFilters.css`

**Interfaces:**
- `ExplorerTable` owns `compactHeader` state; default is expanded.
- Existing `searchControls` remain controlled by `ExplorerHome`; render them full-width when expanded and inline when compact.

- [x] Keep the existing search control in the table heading and available in chart/pivot views.
- [x] Add an accessible collapse button beside `Daftar Transaksi`.
- [x] Expanded: title/count and actions share the first line; search spans the next line.
- [x] Compact: title, smaller search, sorting/help/create controls share one horizontal line; table remains visible.

### Task 2: Keep both table heading levels below the workspace navbar

**Files:**
- Modify: `client/src/features/explorer/components/ExplorerTable.jsx`
- Modify: `client/src/features/explorer/components/ExplorerTable.css`

**Interfaces:**
 After AG Grid is ready, observe toolbar/grid changes and align its existing column header under the toolbar.
 Sticky offsets use 68 px for desktop and 60 px at widths up to 680 px.

- [x] Make the toolbar sticky below the workspace navbar.
- [x] Make the AG Grid column header sticky below both the navbar and measured toolbar.

### Task 3: Improve row density and expand clipped cell text

**Files:**
- Modify: `client/src/features/explorer/components/ExplorerTransactionGrid.jsx`
- Modify: `client/src/features/explorer/components/ExplorerTable.css`

**Interfaces:**
- Default AG Grid row height is 52 px; header height is 46 px; table body type is 13 px.
- `expandedCell` is either `null` or `{ rowId, columnId }`.
- `onCellDoubleClicked` and Enter on the focused cell toggle that one cell; the containing row height is measured from wrapped content.

- [x] Set readable KOP table colors and typography with subtle horizontal separators and a clear hover state.
- [x] Preserve ellipsis in collapsed cells and wrap the selected cell in expanded mode.
- [x] Measure the wrapped cell, update only its row height, restore the default height on collapse, and clear expansion when source rows or column visibility change.
- [x] Ignore the detail action cell and non-overflowing cells.

### Task 4: Verify the final table UX

**Files:**
- Review: all files listed above

- [x] Run frontend tests, lint, and production build from `client/`.
- [x] Review the final diff and browser interactions: compact mode keeps all rows visible; the column heading stays aligned under the toolbar while scrolling; a clipped cell expands with double-click and Enter, then returns to 52 px when collapsed.
- [x] Check responsive compact-header layout rules with the frontend contract test; no separate mobile-device emulation was performed.
