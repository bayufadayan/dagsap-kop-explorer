# Import Divisi via Excel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tambahkan import Excel satu kolom untuk membuat master Divisi baru melalui preview dan commit yang diaudit.

**Architecture:** Buat service backend khusus untuk memvalidasi, memeriksa duplikat, dan menyimpan Divisi beserta `master_revisions` secara atomik. Perluas alur import master frontend yang sudah ada dengan parser kolom nama dan endpoint preview/commit khusus `departments`.

**Tech Stack:** React 19, Express 5, Sequelize, Zod, SheetJS, Vite, ESLint.

**Spec:** `docs/superpowers/specs/2026-12-02-impor-divisi-excel-design.md`

## Global Constraints

- Target data adalah master `departments` (Divisi), bukan `depo_cabang_masters` (Departemen).
- File memuat satu kolom nama dengan header `Nama Divisi` atau `department_name`; maksimal 1.000 baris data.
- Nama harus lolos aturan master Divisi yang ada dan dibandingkan dengan `normalizeMasterName`.
- Jika ada nama kosong, tidak valid, duplikat dalam file, atau sudah terdaftar, tolak seluruh import dan tampilkan baris bermasalah.
- Preview tidak menulis data. Commit memeriksa ulang dan membuat Divisi serta revisinya dalam satu transaksi.
- Gunakan permission `masters.manage`; tidak menambah permission atau migration.
- Pertahankan alur import COA dan Departemen, reset Divisi, transaksi, serta PIC Mapping.

## Review Focus

- Baris kosong dilewati; nama kosong/lebih dari 150 karakter ditampilkan sebagai masalah dan memblokir seluruh commit.
- Nama yang berbeda kapitalisasi atau spasi tetapi memiliki normalisasi sama ditandai duplikat di file dengan nomor baris.
- Nama Divisi yang sudah ada, termasuk nonaktif, tidak diperbarui atau diaktifkan kembali; seluruh file ditolak.
- Jika nama baru masuk setelah preview, commit mengembalikan konflik dan tidak menyimpan sebagian baris.
- Import valid membuat Divisi aktif dan satu revisi create per nama; tidak membuat/mengubah PIC atau transaksi.

---

### Task 1: Add atomic Divisi import API

**Files:**
- Create: `server/src/features/masters/divisionImport.service.js`
- Modify: `server/src/features/masters/masters.routes.js`
- Modify: `server/src/app.js`

**Interfaces:**
- Produces: `divisionImportSchema`, `previewDivisionImport(actor, input)`, and `commitDivisionImport(actor, input)`; payload is `{ rows: [{ row_number, name }] }` and successful commit returns `{ imported }`.
- Routes: `POST /api/v1/masters/departments/import/preview` and `POST /api/v1/masters/departments/import/commit`, both guarded by `masters.manage`.

- [x] **Step 1: Validate and inspect division rows**

Create `divisionImport.service.js`. Clean names with `cleanMasterName`, validate using `validateMasterBody('departments', 'create', ...)`, and derive the duplicate key with `normalizeMasterName`. Report row numbers for invalid names, duplicate normalized names in the file, and names already present in `db.departments`, including inactive records.

- [x] **Step 2: Commit new divisions atomically**

Implement `commitDivisionImport` to re-inspect inside one Sequelize transaction, create only new active `db.departments` records, and write each `department` create revision using `snapshotMaster('departments', record)`. Convert a unique-name race into a clear 409 conflict; no partial rows may remain.

- [x] **Step 3: Register routes and JSON body limits**

Add preview and commit routes guarded by `authorize('masters.manage')`. Add the same 4 MB JSON body limit used by existing master import endpoints in `server/src/app.js`.

- [x] **Step 4: Verify the backend**

From `server/`, run `npm run lint`. Inspect route authorization, duplicate recheck, transaction boundaries, and conflict handling against Review Focus.

### Task 2: Add one-column Excel import to the Divisi master page

**Files:**
- Create: `client/src/features/masters/helper/divisionImport.js`
- Modify: `client/src/features/masters/api/mastersApi.js`
- Modify: `client/src/features/masters/components/CoaImport.jsx`
- Modify: `client/src/features/masters/components/MasterSettingsPanel.jsx`

**Interfaces:**
- Consumes: Task 1 API functions with `{ rows: [{ row_number, name }] }`.
- Produces: the existing import panel can open in Divisi mode and displays the one-column preview, issues, and commit state.

- [x] **Step 1: Parse the first worksheet**

Implement `parseDivisionWorkbook(book, XLSX)` in `divisionImport.js`. Accept one name column with header `Nama Divisi` or `department_name`; reject missing/duplicate name headers, other non-empty columns, formulas, and Excel error cells; skip blank rows, preserve worksheet row numbers, and enforce the 1.000-row cap.

- [x] **Step 2: Add API client functions**

Add `previewDivisionImport(rows)` and `commitDivisionImport(rows)` in `mastersApi.js` for the new preview and commit routes.

- [x] **Step 3: Connect Divisi import to the master page**

Extend `CoaImport.jsx` to receive an explicit master `type` (`accounts`, `depo-cabang`, or `departments`). For `departments`, use `parseDivisionWorkbook` and the new API functions; show a preview with row and Nama Divisi, existing row-level issue handling, and disable commit while issues exist. In `MasterSettingsPanel.jsx`, show **Import Excel** for `type === "departments"` and pass the selected type to the panel.

- [x] **Step 4: Verify the frontend**

From `client/`, run `npm run lint` and `npm run build`. Inspect that the Import Excel button appears for Divisi, displays the one-column preview and duplicate issues, and leaves COA and Departemen import modes intact.
