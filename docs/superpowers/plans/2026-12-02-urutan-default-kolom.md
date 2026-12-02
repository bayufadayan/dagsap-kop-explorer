# Urutan Default Kolom Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ubah urutan default kolom tabel utama KOP Explorer dan menu Atur kolom sesuai urutan yang disepakati, tampilkan Nama Akun, dan tetap sembunyikan Saldo Excel secara default.

**Architecture:** Pertahankan `EXPLORER_COLUMNS` sebagai sumber urutan bersama untuk grid dan menu Atur kolom. Tambahkan renderer Nama Akun di grid dengan memakai `account.name`, yang sudah diserialisasi backend dari snapshot transaksi atau master akun. Perluas validasi Saved Views dan filter query backend agar kolom baru tetap dapat disimpan dan difilter.

**Tech Stack:** React 19, AG Grid 36, Express, Zod, Vite, ESLint.

**Spec:** `docs/superpowers/specs/2026-12-02-urutan-default-kolom-design.md`

## Global Constraints

- Kolom Detail tetap terkunci paling kiri.
- Urutan data: Tanggal, Departemen, PIC, Divisi, No. Akun, Nama Akun, Keterangan, Reference No., Debet, Kredit, Sisa Saldo, Saldo Excel, Periode, Asal KOP.
- Saldo Excel tetap tersedia tetapi tidak dicentang secara default.
- Tabel Mode Sementara, permission, filter, dan perilaku drag tidak berubah.
- Backend hanya memperluas validasi kolom/filter dan pemetaan filter Saved Views; tidak ada migration database.

## Review Focus

- Transaksi lama memakai snapshot Nama Akun; jika kosong, grid memakai nama dari relasi akun yang diserialisasi backend.
- Saldo Awal yang membawa snapshot akun dapat menampilkan Nama Akun.
- Transaksi tanpa data akun menampilkan tanda kosong yang sama dengan kolom akun lain, tanpa error.
- Filter header Nama Akun divalidasi dan mencari `account_name_snapshot`; Saved View yang memuat kolom/filter baru diterima, dan konfigurasi lama tetap valid.
- Saldo Excel tetap dapat dipilih dari Atur kolom, meski tidak tampil pada konfigurasi awal.

---

### Task 1: Reorder shared transaction columns and display account name

**Files:**
- Modify: `client/src/features/views/helper/viewsColumns.js`
- Modify: `client/src/features/explorer/components/ExplorerTransactionGrid.jsx`
- Modify: `client/src/features/explorer/components/ExplorerGridHeader.jsx`
- Modify: `server/src/features/views/views.validation.js`
- Modify: `server/src/features/explorer/explorer.validation.js`
- Modify: `server/src/features/explorer/explorer.service.js`

**Interfaces:**
- Consumes: `serializeTransaction()` returns `account: { id, code, name } | null` from `server/src/features/explorer/explorer.service.js`.
- Produces: `EXPLORER_COLUMNS` contains the agreed order and a `Nama Akun` entry; `DEFAULT_EXPLORER_COLUMN_KEYS` includes it and continues excluding `reported_balance`; Saved Views and column filter validation accept `account_name` and the service filters its stored snapshot.

- [x] **Step 1: Reorder the shared column definition**

In `viewsColumns.js`, put the keys in the exact order from Global Constraints. Add `{ key: "account_name", label: "Nama Akun" }` after `account`. Keep the existing default filter that excludes `reported_balance`.

- [x] **Step 2: Render the account name**

In the grid cell renderer, handle `account_name` using `data.account?.name || "-"`. Keep the existing `account` renderer for the account number.

- [x] **Step 3: Accept the account name in saved view configurations**

Add `account_name` to `VIEW_COLUMNS` in `server/src/features/views/views.validation.js`. Keep all existing column names accepted so stored view configurations remain valid.

- [x] **Step 4: Validate and map the account name filter**

Add `account_name` with a 180-character text filter to `columnFiltersSchema` in `server/src/features/explorer/explorer.validation.js`. Map it to `account_name_snapshot` in `filterConditions()` in `server/src/features/explorer/explorer.service.js`. Set the Nama Akun filter input's `maxLength` to 180 in `ExplorerGridHeader.jsx`; preserve existing limits for other columns.

- [x] **Step 5: Verify frontend and backend**

From `client/`, run `npm run lint` and `npm run build`. From `server/`, run `npm run lint`. Inspect that `Detail` remains pinned left, the table and Atur kolom use the shared order, `Nama Akun` is included by default and accepted in Saved Views, its header filter accepts 180 characters and maps to the stored account name, and `Saldo Excel` remains unchecked. Confirm missing account values render as `-` and saved views without `account_name` remain valid.
