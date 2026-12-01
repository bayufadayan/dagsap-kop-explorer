# Impor PIC Otomatis Implementation Plan

**Goal:** Buat PIC yang belum terdaftar otomatis saat transaksi dari Excel disimpan, tanpa permission kelola master.

**Architecture:** Pertahankan pemeriksaan, scope, keputusan baris, transaksi database, audit dan rollback impor yang ada. Preview tidak meminta persetujuan PIC; commit membuat mapping PIC hanya untuk baris yang ditulis dan divisi aktif. Frontend menampilkan informasi singkat, bukan checkbox PIC.

**Tech Stack:** Express, Sequelize, MySQL, React, node:test.

**Spec:** `docs/superpowers/specs/2026-12-02-impor-pic-otomatis-design.md`.

## Batasan dan fokus review

- Permission impor hanya menambah PIC; akun, divisi, dan master lain tetap butuh izin dan persetujuan.
- Nama dan divisi menentukan identitas; PIC nonaktif tetap ditolak.
- Baris skip/reject, preview, impor gagal, dan rollback tidak meninggalkan PIC baru aktif.
- Impor bersamaan tidak boleh membuat PIC duplikat atau menyimpan transaksi sebagian.
- API lama yang masih mengirim persetujuan PIC tetap dapat digunakan tanpa memperluas hak akses.

## Checklist

- [x] Tambah tes regresi preview dan commit: PIC baru tanpa persetujuan/permission master; PIC nonaktif; divisi lain; skip/reject; izin master lain tetap berlaku.
- [x] Ubah validasi awal, preview, dan commit backend secara atomik, beserta audit dan kompatibilitas payload.
- [x] Ubah review impor frontend untuk informasi PIC otomatis dan hilangkan persetujuan PIC.
- [x] Uji MySQL terisolasi untuk rollback dan operasi bersamaan, serta jalankan seluruh test, lint, build, dan periksa diff.
