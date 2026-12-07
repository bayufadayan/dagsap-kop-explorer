# Panduan Aplikasi Implementation Plan

> **For agentic workers:** Use executing-plans to implement this plan in this session.

**Goal:** Membuat tour aplikasi dan panduan import interaktif yang mengikuti keadaan nyata aplikasi.

**Architecture:** Driver.js menyorot elemen frontend yang tersedia. State React menggerakkan panduan import melalui hasil pemilihan file, validasi, review, dan penyimpanan; pengguna tetap melakukan tindakan dan konfirmasi sendiri.

**Tech Stack:** React, Driver.js, TanStack Query, CSS, Node tests.

**Spec:** `docs/superpowers/specs/2026-12-08-panduan-aplikasi-design.md`

## Global Constraints

- Gunakan Ponytail, bay-frontend, frontend-design, dan DESIGN.md; jangan ubah backend atau schema.
- Jangan buat file atau transaksi contoh, pilih keputusan review, atau simpan otomatis.
- Panduan import hanya untuk `imports.create`; tour mengikuti elemen dan permission yang tersedia.
- Penutupan panduan tidak mengubah data atau membatalkan draft.

## Review Focus

- Pengguna membatalkan pemilihan file, file gagal dibaca, validasi gagal, atau commit gagal: guide tidak maju seolah berhasil.
- Kolom otomatis terdeteksi, perlu perbaikan, atau ada keputusan review: pengguna tetap bisa berinteraksi dan melanjutkan ketika siap.
- Menu tertutup, komponen dirender ulang, target tidak ada, permission terbatas, atau mode data kosong: guide tidak menunjuk elemen tersembunyi atau macet.
- Panduan ditutup, modal ditutup, atau komponen dilepas: bersihkan overlay, listener, dan instance tanpa mengubah draft.
- Layar mobile dan modal berlapis: target, fokus, dan kontrol dapat digunakan.

### Task 1: Driver.js dan pintu masuk

**Files:** `client/package.json`, `client/package-lock.json`, `client/src/features/home/FloatingToolbar.jsx`, `client/src/features/home/ExplorerHome.jsx`, serta komponen/CSS panduan baru pada `client/src/features/home/`.

- [ ] Tambahkan driver.js dari registry dan gunakan versi yang terpasang; tidak menambahkan library lain.
- [ ] Tambahkan tombol Panduan ke floating toolbar, menu light berisi Take a tour dan Panduan Import Excel sesuai permission.
- [ ] Implementasikan tour singkat dengan Next/kembali/tutup, target yang tersedia pada layar dan cleanup saat ditutup.
- [ ] Periksa keyboard, layar sempit, mode kosong, dan akun tanpa izin import.

### Task 2: Panduan import interaktif

**Files:** `client/src/features/home/ExplorerHome.jsx`, `client/src/features/imports/components/ImportInspectorModal.jsx`, `client/src/features/imports/components/OfficialImportDraftResults.jsx`, `client/src/features/imports/components/ImportCommitReviewPanel.jsx`, serta logika panduan frontend yang diperlukan.

- [ ] Identifikasi target stabil dan hubungkan transisi dengan state yang sudah ada: modal terbuka, workbook terbaca, konfigurasi siap, draft validasi tersedia, review terbuka, dan commit berhasil.
- [ ] Tunggu tindakan pengguna, tangani kegagalan, pembatalan, target hilang, review yang membutuhkan keputusan, penutupan modal dan guide tanpa memodifikasi alur import.
- [ ] Setelah commit berhasil, arahkan pengguna menutup inspector dan melihat daftar transaksi yang tersedia. Pertahankan konfirmasi dan izin yang ada.
- [ ] Tambah tes yang bermakna untuk transisi berhasil/gagal dan cleanup; jalankan tes terkait, `npm run lint`, dan `npm run build` di `client/`.
- [ ] Uji interaksi desktop/mobile dengan file dan database percobaan, termasuk kondisi gagal dan commit berhasil; laporkan secara jelas jika environment uji tidak tersedia.
