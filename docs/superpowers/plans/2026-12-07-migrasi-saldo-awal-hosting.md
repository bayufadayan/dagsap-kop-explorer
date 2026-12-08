# Migrasi Saldo Awal Hosting Implementation Plan

> **For agentic workers:** Use executing-plans to implement this plan task-by-task.

**Goal:** Menjalankan migration saldo awal pada database hosting sambil mempertahankan keunikan dan data yang ada.

**Architecture:** Sesuaikan migration yang gagal untuk pemasangan baru dan pemulihan parsial, dengan kolom biasa, trigger insert/update, dan indeks unik. Database yang telah mencatat migration diperiksa secara terpisah; jangan menganggap perubahan file migration akan berjalan ulang.

**Tech Stack:** Sequelize CLI, MySQL/MariaDB, Node.js.

**Spec:** `docs/superpowers/specs/2026-12-07-migrasi-saldo-awal-hosting-design.md`

## Global Constraints

- Pertahankan rumus dan indeks unik saldo awal aktif; jangan hapus data.
- Jangan menjalankan perubahan pada database hosting selama pengembangan.
- DDL dapat auto-commit; cek kondisi aktual dan hentikan pada struktur yang tidak dikenal.
- Gunakan database percobaan terpisah; verifikasi terhadap versi hosting dan MySQL proyek jika tersedia.

## Review Focus

- Migration lama sudah tercatat: pembaruan file tidak dijalankan ulang.
- DDL gagal di tengah: pemulihan tidak boleh meninggalkan data tanpa perlindungan secara diam-diam.
- Trigger sudah ada tetapi definisinya berbeda: jangan menimpa tanpa memeriksa.
- Data lama atau dua proses bersamaan: pertahankan keunikan dan cegah hilangnya data.
- Database hosting memakai nama metadata atau izin trigger yang berbeda: laporkan dan hentikan dengan jelas.

### Task 1: Migration dan pemulihan

**Files:** `server/src/database/migrations/20261111230000-opening-balance-per-file.cjs`, `server/tests/openingBalanceMigration.test.js`, `server/tests/openingBalanceMigration.mysql.test.js`.

- [ ] Tulis pemeriksaan untuk database kosong, kolom/trigger/index yang sudah ada, kondisi parsial, data duplikat, dan rollback; gunakan fixture sintetis dan database uji terpisah.
- [ ] Terapkan kolom biasa dan trigger sebelum insert/update sesuai rumus lama; isi data lama, periksa konsistensi dan pasang indeks unik sebelum melepas indeks lama. Bila bentuk struktur tidak sesuai, hentikan dengan pesan jelas.
- [ ] Pastikan rollback memeriksa konflik sebelum mengembalikan indeks lama dan membersihkan trigger milik migration.
- [ ] Jalankan tes yang relevan, `npm run check`, dan `npm run lint` dari `server/`; bedakan hasil mock dan database nyata.

### Task 2: Database terpasang dan panduan

**Files:** `server/src/scripts/verifySchema.js`, `README.md`, dan migration tambahan hanya bila diperlukan setelah struktur aktual diketahui.

- [ ] Siapkan pemeriksaan baca-saja terhadap versi database, riwayat migration, kolom, trigger dan indeks; jangan mencatat migration atau mengubah database secara otomatis berdasarkan nama saja.
- [ ] Dokumentasikan cara memeriksa database yang sudah mencatat migration dan pemulihan DDL parsial, termasuk perbedaan nama `SequelizeMeta` dan `sequelizemeta`.
- [ ] Uji skenario database percobaan yang meniru file hosting dan MySQL proyek, termasuk insert, update, hapus, restore, data lama, duplikat, dan proses bersamaan. Catat jika versi hosting atau izin trigger belum tersedia.
