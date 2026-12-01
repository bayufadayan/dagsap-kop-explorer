# Checklist filter floating tools Implementation Plan

> **For agentic workers:** Use executing-plans; track work with checkboxes.

**Goal:** Filter data mendukung beberapa pilihan dengan tab Asal KOP dan scope akses yang konsisten.

**Architecture:** Gunakan array untuk pilihan jamak dengan serialisasi JSON pada query dan saved view; pertahankan parameter tunggal lama. Backend menerapkan OR dalam kolom dan AND antar kolom serta scope share secara terpisah. Sinkronkan tab origin tunggal dengan preferensi periode yang ada.

**Tech Stack:** React, Express, Sequelize, Zod, node:test.

**Spec:** `docs/superpowers/specs/2026-12-01-multi-select-floating-filters-design.md`

## Global Constraints

- Perubahan berlaku untuk Divisi, Kode akun, Asal KOP, Departemen, dan Jenis record; pertahankan izin, data, dan filter lama.
- Nol origin berarti ALL tanpa filter, satu origin berarti tab origin, beberapa origin berarti ALL terfilter; preferensi periode origin tetap tersimpan.
- Tidak ada migrasi database atau commit tanpa permintaan pengguna.

## Review Focus

- Nilai lama tetap diterima, array tidak valid ditolak, dan nama dengan koma tidak terpecah.
- `Belum diisi` digabung dengan nilai terisi tanpa menghilangkan NULL.
- Pilihan share tidak memperluas filter tetap atau scope origin.
- Saved view lama, baru, reset, grafik, pivot, ekspor dan navigasi memakai pilihan sama.
- Tombol checklist dapat dipakai keyboard dan daftar pencarian tidak menutup ketika memilih.

### Task 1: Kontrak backend

**Files:** `server/src/features/explorer/explorer.validation.js`, `explorer.service.js`, `server/src/features/views/views.validation.js`, `server/tests/multiSelectFilters.test.js`.

- [x] Tambah tes gagal untuk array JSON valid dan rusak, OR nilai/NULL, filter share dan nilai tunggal lama.
- [x] Implementasikan parameter jamak terpisah, validasi saved view, kondisi Sequelize dan pembatasan scope; jalankan tes hingga lulus.

### Task 2: Checklist dan sinkronisasi UI

**Files:** `client/src/features/explorer/components/ExplorerFilters.jsx`, komponen checklist baru, `client/src/features/home/ExplorerHome.jsx`, helper dan tes.

- [x] Tulis dan jalankan tes gagal untuk serialisasi dan transisi nilai origin; kompatibilitas saved view lama tercakup di tes server, reset diuji di browser.
- [x] Implementasikan checklist yang dapat dicari dan dioperasikan keyboard, sinkronisasi tab/period serta chip filter; jalankan tes terkait hingga lulus.

### Task 3: Integrasi dan verifikasi

- [ ] Uji browser desktop dan interaksi keyboard, termasuk origin 0/1/banyak serta pemulihan periode. Desktop, keyboard, reset, dan origin 0/1 sudah diuji; data browser hanya memiliki satu origin sehingga origin banyak belum teruji secara langsung.
- [x] Jalankan test, lint, build frontend, test dan lint backend; perbaiki kegagalan.
- [x] Tinjau diff, kompatibilitas saved view/share, dan catat batas pengujian.

**Catatan:** Browser menguji dua divisi dan satu origin. Enam tes integrasi MySQL dilewati oleh konfigurasi pengujian yang tersedia. Review independen menemukan kasus scope saldo, drilldown, dan batas 100 pilihan; ketiganya diperbaiki. Build memperingatkan ukuran beberapa bundle yang sudah besar.
