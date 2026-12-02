# Import Asal KOP via Excel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tambahkan import Excel satu kolom untuk membuat master Asal KOP baru melalui preview dan commit yang diaudit.

**Architecture:** Tambahkan service backend khusus untuk validasi, pemeriksaan duplikat, dan penulisan Asal KOP beserta revisinya secara atomik. Tambahkan parser workbook dan mode Asal KOP ke panel import master yang sudah ada.

**Tech Stack:** React 19, Express 5, Sequelize, Zod, SheetJS, Node test runner, Vite, ESLint.

**Spec:** `docs/superpowers/specs/2026-12-02-impor-asal-kop-excel-design.md`

## Global Constraints

- Target data `kop_origin_masters` (master Asal KOP), bukan nilai transaksi atau master lain.
- Header wajib `origin_location_name`; maksimal 1.000 baris data.
- Validasi nama menggunakan `validateMasterBody('kop-origins', 'create')` dan identitas menggunakan `normalizeOrigin`.
- File ditolak seluruhnya jika ada nama tidak valid, duplikat di file, atau nama yang sudah ada termasuk nonaktif.
- Preview tidak menulis; commit memeriksa ulang dan menyimpan master beserta `master_revisions` dalam satu transaksi.
- Kedua endpoint membutuhkan `masters.manage` serta cakupan Semua Asal KOP; tidak ada permission atau migration baru.
- Pertahankan mode import COA, Departemen, dan Divisi.

## Review Focus

- Nama dibandingkan persis setelah `normalizeOrigin`: kapitalisasi dan spasi luar dinormalisasi, aksen dipertahankan mengikuti `utf8mb4_bin`, termasuk saat mencari record nonaktif. **Test:** exact duplicate, accent-distinct names, and existing normalized origin.
- Nama yang masih lolos batas sebelum lowercase tetapi bertambah panjang melewati 150 karakter sesudah normalisasi ditolak per baris. **Test:** `149 × A + İ` reports a row issue.
- Format kosong jauh di luar data tidak membuat file pendek dianggap melewati batas; rumus dan error cell tetap ditolak. **Test:** parser sparse-range, formula, and error-cell cases.
- Nama lebih dari batas master ditunjukkan dengan nomor baris; tidak ada commit parsial. **Test:** inspect invalid names and commit recheck.
- Akun dengan origin scope terbatas tidak bisa mengimpor. **Test:** preview/commit scope guards and UI permission gate.

---

### Task 1: Add audited Asal KOP import API

**Files:**
- Create: `server/src/features/masters/originImport.service.js`
- Modify: `server/src/features/masters/masters.routes.js`
- Modify: `server/src/app.js`
- Test: `server/tests/originImport.test.js`

**Interfaces:**
- Produces `originImportSchema`, `inspectOriginRows(rows, findMatches)`, `previewOriginImport(actor, input)`, and `commitOriginImport(actor, input)`.
- Payload `{ rows: [{ row_number, name }] }`; commit returns `{ imported }`.
- Routes `POST /api/v1/masters/kop-origins/import/preview` and `/commit`.

- [x] **Step 1: Test origin validation and duplicates** — reject file duplicates and existing normalized names; report row numbers; reject scoped actors.
- [x] **Step 2: Implement preview and atomic commit** — use the origin master validation/normalizer, `kop_origin_masters`, serializable transaction, and one `kop_origin` create revision per row.
- [x] **Step 3: Register protected routes and 4 MB JSON limits** — guard both routes with `authorize('masters.manage')` and reject restricted origin/report scopes in the service.
- [x] **Step 4: Verify backend** — run the focused test, `npm test`, and `npm run lint` in `server/`.

### Task 2: Add one-column Excel import to Asal KOP master

**Files:**
- Create: `client/src/features/masters/helper/originImport.js`
- Modify: `client/src/features/masters/api/mastersApi.js`
- Modify: `client/src/features/masters/components/CoaImport.jsx`
- Modify: `client/src/features/masters/components/MasterSettingsPanel.jsx`
- Test: `client/tests/originImport.test.js`

**Interfaces:**
- Consumes Task 1 API functions with `{ rows: [{ row_number, name }] }`.
- Produces an Asal KOP import mode with preview, row-level issues, and commit action.

- [x] **Step 1: Test and implement workbook parser** — read first sheet; require one `origin_location_name` column; skip blank rows, preserve source row numbers, cap 1,000 data rows, reject extra columns/formulas/errors.
- [x] **Step 2: Add API functions and test them with the parser** — add preview and commit calls for `/masters/kop-origins/import/*`.
- [x] **Step 3: Connect the protected Asal KOP import mode** — extend `CoaImport` and display its button only to `masters.manage` users with `originScope === null`.
- [x] **Step 4: Verify frontend** — run the focused test, `npm test`, `npm run lint`, and `npm run build` in `client/`; inspect that other import modes retain their routes and parsing.
