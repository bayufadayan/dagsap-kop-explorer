# Riwayat Upload Implementation Plan

> **For agentic workers:** Use the executing-plans sub-skill to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a permission-scoped upload history page for prepared Excel import batches.

**Architecture:** Add a read-only, paginated query over `import_batches`, applying the existing actor scopes and filters on the server. Add a React log explorer page and route it from the floating settings menu beside Riwayat Sesi.

**Tech Stack:** Express, Sequelize/MySQL, Zod, React, TanStack Query, Bootstrap, CSS.

**Spec:** `docs/superpowers/specs/2026-12-07-riwayat-upload-design.md`

## Global Constraints

- Use `import_batches`; no table or migration is needed.
- Use `imports.history.view` and existing Asal KOP/report scopes.
- Only show batches created after file preparation; rejected pre-review uploads are not logged.
- Keep the light log explorer style and place the entry beside Riwayat Sesi in the settings menu.

## Review Focus

- Search text containing `%`, `_`, or `\` must be treated literally; check in the history query.
- Invalid period/status/page values must be rejected by query validation; check the route schema.
- A period filter must match the exact report year and month; check the backend query.
- Origin/report-scoped users and share sessions must only see batches in their scope; check the service conditions.
- Empty results and first/last-page controls must remain clear and disabled appropriately; check the React page.

---

### Task 1: Read-only import history API

**Files:**
- Create: `server/src/features/imports/imports.history.js`
- Modify: `server/src/features/imports/imports.routes.js`

**Interface:**
- Route: `GET /api/v1/imports/history`
- Query: `page` (default 1), `limit` (default 50, maximum 100), `search`, `asal_kop`, `period` (`YYYY-MM`), `status`.
- Service: `listImportHistory(actor, { page, limit, search, asal_kop, period, status })`.
- Result: `{ rows, pagination: { page, limit, total, total_pages } }`; each row has `id`, `filename`, `asal_kop`, `actor`, `status`, `created_at`, `report_year`, and `report_month`.

- [x] Add strict Zod validation and register `/history` before the `/:id` route.
- [x] Query batches newest-first with literal search, exact origin/period/status filters, server pagination, `originScopeWhere`, report scope, and share-session ownership.
- [x] Map only fields needed by the table; do not return file hashes, mapping, or raw validation details.
- [x] Run `npm run check` and `npm run lint` from `server/`; both must exit successfully.

### Task 2: Riwayat Upload log explorer page

**Files:**
- Create: `client/src/features/imports/ImportHistoryPage.jsx`
- Create: `client/src/features/imports/ImportHistoryPage.css`
- Modify: `client/src/features/imports/api/importsApi.js`
- Modify: `client/src/features/home/ExplorerCommandBar.jsx`
- Modify: `client/src/features/home/ManagementPage.jsx`
- Modify: `client/src/App.jsx`

**Interface:**
- API client: `getImportHistory({ page, limit, search, asal_kop, period, status })`.
- Page: `ImportHistoryPage({ onClose })`, using the result contract from Task 1.
- Route: `/riwayat-upload`, gated by `imports.history.view`.

- [x] Add the API client and React Query key for all active filters.
- [x] Build the compact light table with waktu proses, pengunggah, Asal KOP, periode laporan, nama file, and readable status labels; include search, filters, reset, loading/error/empty states, and pagination.
- [x] Add the settings-menu link beside Riwayat Sesi and wire the management route and page permission.
- [x] Run `npm run lint` and a production build from `client/`; use `--configLoader native` if sandbox access blocks the default config bundler.
