# Import COA Excel Implementation Plan

> **For agentic workers:** Use executing-plans and track steps below.

**Goal:** Pengguna mengimpor COA baru dari Excel, dengan penolakan penuh jika ada duplikat.

**Architecture:** Browser membaca file Excel dan mengirim baris serta nomor aslinya ke API preview. Server memvalidasi seluruh baris dan benturan; commit memvalidasi ulang di dalam transaksi dan mencatat audit tiap akun, dengan unique constraint sebagai perlindungan concurrency.

**Tech Stack:** React, xlsx, Express, Zod, Sequelize, MySQL, node:test.

**Spec:** `docs/superpowers/specs/2026-12-01-coa-excel-import-design.md`

## Global Constraints

- Jangan update akun lama atau menyimpan sebagian file, termasuk ketika ada benturan bersamaan.
- `code`/`name` tetap dan permission `masters.manage`, scope, audit, validasi, serta perubahan workspace sebelumnya dipertahankan.
- File .xlsx/.xls sampai 8 MB, maksimal 1000 baris; batasi payload API dan tampilkan kesalahan yang jelas.
- Tidak ada migration baru atau commit tanpa permintaan.

## Review Focus

- Kode duplikat dalam file, dalam database termasuk nonaktif, perbedaan kapitalisasi, dan akun yang ditambahkan setelah preview ditolak.
- Baris invalid atau audit gagal tidak meninggalkan akun sebagian; dua commit bersamaan tidak membuat duplikat.
- Nomor Excel dengan format nol di depan tetap menjadi teks; angka 0/1 bukan nilai kosong.
- File kosong, header salah, ukuran/batas baris, formula, dan file rusak menghasilkan pesan yang dapat dipahami.
- Permission dan scope berlaku di preview maupun commit; nomor baris ditampilkan tanpa mengekspos data di luar hak akses.

### Task 1: Backend preview dan commit

**Files:** `server/src/features/masters/coaImport.*`, `masters.routes.js`, `server/src/app.js`, tes server.

- [x] Tulis tes gagal untuk validasi, duplikat file/database, commit atomik, audit dan benturan concurrency; implementasikan preview dan commit yang memeriksa ulang.
- [x] Jalankan tes backend dan MySQL terisolasi, termasuk permission dan perlindungan constraint.

### Task 2: Import UI dan parsing

**Files:** `client/src/features/masters/components/CoaImport.*`, `MasterSettingsPanel.jsx`, `client/src/features/masters/helper/`, `api/mastersApi.js`, tes client.

- [x] Tulis tes parsing workbook, header, 0, nol depan, duplikat, file invalid; implementasikan parsing dan tampilan preview/konfirmasi/hasil, dengan tab COA.
- [x] Uji UI browser dan alur valid/duplikat tanpa membuat data pengguna.

### Task 3: Verifikasi

- [x] Jalankan tes, lint, build frontend, tes/lint/check backend, review independen, dan diff akhir; perbaiki kegagalan.

Catatan: Browser memeriksa preview file valid dan penolakan duplikat tanpa menyimpan data. Tes MySQL terisolasi menguji penyimpanan, audit gagal, scope, dan import bersamaan. Review independen menemukan masalah normalisasi, kolasi, dan deadlock; masing-masing ditangani. Import file dibatasi 8 MB dan 1000 baris, sementara request API dibatasi 4 MB.
