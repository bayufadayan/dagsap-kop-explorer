# Import Departemen dan Reset Master Implementation Plan

> **For agentic workers:** Use executing-plans, track steps below, and preserve existing workspace changes.

**Goal:** Mengelola informasi FINA, mengimpor Departemen baru, dan mereset setiap jenis master secara aman.

**Architecture:** Migration memperluas master Departemen dan permission; API import menggunakan preview dan commit atomik. Reset menggunakan preview yang terikat aktor dan snapshot, pemeriksaan dependensi serta transaksi database; UI menampilkan hasil dan konflik sebelum eksekusi.

**Tech Stack:** React, Express, Sequelize, MySQL, Zod, node:test.

**Spec:** `docs/superpowers/specs/2026-12-01-department-import-master-reset-design.md`

## Global Constraints

- Tidak mengubah transaksi/master lain untuk memaksa reset; riwayat master dihapus hanya jika tidak dipakai dan rollback batch tidak rusak.
- Izin reset terpisah untuk COA, Divisi, PIC, Departemen, dan Asal KOP; perubahan harus tahan race dan diaudit.
- Field FINA opsional berupa teks, nama Departemen tetap unik, tidak ada aturan unik baru untuk kode FINA.
- Tidak ada commit tanpa permintaan; perubahan yang sudah benar tetap dipertahankan.

## Review Focus

- Baris transaksi di trash, PIC, alias Departemen, origin scope, batch import dan revisi yang masih membutuhkan master tidak boleh rusak.
- Preview kedaluwarsa, digunakan ulang, milik aktor lain, atau datanya berubah tidak boleh menghapus.
- Dua reset/import bersamaan dan perubahan data bersamaan tidak menghapus data yang belum disetujui; kegagalan audit membatalkan perubahan.
- Nilai 0 dan nol awal di Excel, data kosong, nama duplikat dan input yang gagal normalisasi ditangani.
- Migrasi preserves existing data, audit lama dan permission sesuai scope, dan fitur lain tidak berubah.

### Task 1: Field FINA

**Files:** model dan migration `department_masters`, masters service/validation/helper, form/list/history, tests.
- [x] Tulis tes gagal untuk field opsional dan histori lama; implementasikan migration, form dan API, lalu verifikasi data lama di MySQL sementara.

### Task 2: Import Departemen

**Files:** server dan client feature `masters`, parser Excel, API dan tes terkait.
- [x] Tulis tes gagal untuk parsing, duplikat dan penyimpanan atomik; implementasikan preview/commit dan UI.
- [x] Verifikasi MySQL terisolasi, validasi, scope, audit dan concurrency.

### Task 3: Reset per jenis master

**Files:** permission registry/seed, backend reset service/routes/repository, client akses dan panel reset, tes.
- [x] Tulis tes gagal untuk lima permission, dependensi dan preview, kemudian implementasikan sistem reset atomik dan audit.
- [x] Uji MySQL terisolasi termasuk referensi terhapus, perubahan sejak preview, pencabutan akses, kegagalan audit dan concurrency; history impor diperiksa dengan tes konflik.

### Task 4: Verifikasi akhir
- [x] Jalankan test/lint/build frontend dan test/lint/check backend serta migration uji; review independen dan periksa diff. Browser membuka form dan panel import; unggah lanjutan tidak dapat diuji karena layanan computer use terputus.

Catatan: Browser berhasil membuka form dan panel import Departemen, tetapi layanan computer use terputus saat mencoba uji unggah; parser dan API diuji otomatis dengan data sementara. Permission reset disinkronkan ke katalog tetapi tidak diberikan otomatis. Untuk reset master berbasis nama, pemeriksaan referensi lama masih perlu memindai transaksi dan riwayat terkait, sehingga dapat memakan waktu pada database besar. Lima jenis reset, migrasi lama, alias, catatan rollback, transaksi terhapus, revokasi akses, race, dan kegagalan audit diuji pada MySQL terisolasi.
