# Informasi tambahan master akun Implementation Plan

> **For agentic workers:** Use executing-plans and track steps below.

**Goal:** Kelola type, dr_cr dan notes opsional pada master akun, tanpa mengubah transaksi.

**Architecture:** Migration menambahkan kolom nullable ke accounts. Model, validasi dan service master meneruskan field serta merekam snapshot audit; frontend menampilkan dan menyunting field pada akun.

**Tech Stack:** MySQL, Sequelize, Express, Zod, React, node:test.

**Spec:** `docs/superpowers/specs/2026-12-01-account-additional-fields-design.md`

## Global Constraints

- Pertahankan code/name, akun lama, permission, versi, audit, impor dan transaksi; tidak ada enum atau perhitungan baru.
- type VARCHAR(100), dr_cr VARCHAR(20), notes TEXT, semua nullable; update parsial tidak menghapus field yang tidak dikirim.
- Jangan commit kecuali diminta.

## Review Focus

- Database lama tetap dapat dimigrasikan tanpa kehilangan akun; rollback migration tidak dijalankan pada database pengguna.
- Teks kosong menghapus nilai, field yang dihilangkan tetap ada, dan payload lama tetap diterima.
- Audit before/after berisi tiga nilai baru; versi konflik dan izin tetap dilindungi.
- Form dan daftar menyajikan data baru tanpa mengganggu master lain atau responsif.
- Impor atau update lama tidak menghapus informasi baru.

### Task 1: Schema dan API

**Files:** `server/src/database/migrations/`, `server/src/database/models/accounts.model.js`, `server/src/features/masters/masters.validation.js`, `masters.helper.js`, `masters.service.js`, `server/tests/accountAdditionalFields.test.js`.

- [x] Tulis tes gagal untuk payload lama, panjang, null/kosong, snapshot audit dan perubahan parsial; jalankan.
- [x] Tambahkan migration, model, validasi dan service; jalankan tes hingga lulus. Uji migration pada database uji jika tersedia.

### Task 2: Halaman master akun

**Files:** `client/src/features/masters/components/MasterEditorForm.jsx`, `MasterSettingsPanel.jsx`, `MasterHistory.jsx`, CSS bila perlu, tes terkait.

- [x] Tambah tes terkait form, daftar dan riwayat, lalu implementasikan field opsional dan tampilannya dengan gaya aplikasi.
- [x] Uji integrasi melalui browser jika environment mendukung tanpa mengubah data pengguna.

### Task 3: Verifikasi

- [x] Jalankan tes, lint dan build frontend, tes/lint/check backend, pemeriksaan migration, serta diff akhir. Catat pengujian yang tidak tersedia.

Catatan: Migration dan rollback diuji pada database MySQL sementara dengan akun lama, serta migration diterapkan di development. Pengujian MySQL tambahan meliputi pembuatan akun, audit, dan dua perubahan bersamaan. Browser menguji daftar dan form tanpa menyimpan data pengguna. Review menemukan dan memperbaiki kompatibilitas rollback untuk snapshot impor lama.
