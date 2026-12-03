# Pemilih Periode Asal KOP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement task by task; checkbox steps track progress.

**Goal:** Pemilihan tahun dan banyak bulan laporan per Asal KOP konsisten pada setiap tampilan dan tersimpan di browser.

**Architecture:** Gunakan satu sumber filter aktif di ExplorerHome; representasikan banyak bulan dengan parameter query baru yang tervalidasi dan diterapkan melalui filter laporan bersama. Simpan preferensi per aktor dan Asal KOP secara lokal, sedangkan saved view dan share tetap mengikuti konfigurasi dan batas izin server.

**Tech Stack:** React, TanStack Query, Express, Sequelize, Zod, node:test.

**Spec:** `docs/superpowers/specs/2026-12-01-origin-period-selector-design.md`

## Global Constraints

- DEFAULT semua tahun dan semua bulan; ALL tidak menerapkan periode tersimpan suatu Asal KOP.
- Filter bulan adalah bulan laporan; bulan tunggal lama dan tautan lama tetap berfungsi.
- Reset hanya membersihkan preferensi periode untuk Asal KOP aktif; hak akses dan scope tetap berlaku.
- Jangan migrasikan database untuk localStorage; jangan mengubah perhitungan saldo lintas laporan.
- Pertahankan perubahan workspace yang belum di-commit.

## Review Focus

- Saved view atau share lama dengan satu bulan tetap menghasilkan data yang sama.
- Bulan terpilih nonberurutan, misalnya JAN dan MAR, tidak memasukkan FEB.
- Scope share tetap membatasi origin dan laporan sekalipun query atau localStorage dimanipulasi.
- Storage tidak tersedia, rusak, atau berisi bulan tidak valid tidak menyebabkan error atau filter tersembunyi.
- Perubahan tab, reset, dan kembali dari browser tidak mencampurkan pilihan antar Asal KOP atau aktor.

### Task 1: Kontrak multi bulan dan scope backend

**Files:** Modify `server/src/features/explorer/explorer.validation.js`, `server/src/features/explorer/explorer.service.js`, validation/service lain yang menggunakan report query; inspect `server/src/features/export/` and `server/src/features/shares/`. Test di suite explorer dan export server yang sudah ada.

**Interfaces:** Query opsional `months` adalah daftar angka 1–12 dipisahkan koma, unik dan terurut setelah validasi; `month` tetap diterima untuk klien lama. Tolak kombinasi `month` dan `months` yang ambigu. Tanpa parameter artinya semua bulan.

- [ ] Tambahkan tes gagal: JAN+MAR mengecualikan FEB untuk tabel, grafik, pivot, detail, posisi dan ekspor; input kosong/tidak valid/duplikat dan kombinasi `month`+`months` ditangani eksplisit.
- [x] Tambahkan tes scope report/share: daftar bulan yang tidak mencakup bulan tetap tidak memperluas hasil; satu bulan lama tidak berubah.
- [x] Jalankan tes untuk memastikan gagal pada kontrak baru, kemudian implementasikan validasi dan kondisi `Op.in` pada pemilihan laporan bersama, tanpa mengubah kalkulasi saldo.
- [ ] Jalankan ulang tes backend terkait; hasil tabel, grafik, pivot, drilldown, dan ekspor harus memakai himpunan laporan yang sama.

### Task 2: Saved view dan penyimpanan preferensi

**Files:** Modify `server/src/features/views/views.validation.js` dan service terkait; create helper di `client/src/features/home/helper/`; modify `client/src/features/home/ExplorerHome.jsx`, `client/src/features/explorer/helper/filterState.js` dan helper saved view terkait. Test di suite saved view dan helper client/server.

**Interfaces:** Filter internal `months` berupa array angka unik 1–12; array kosong berarti semua. Query menggunakan `months` CSV, dan nilai `month` lama dinormalisasi menjadi array satu elemen saat membaca saved view.

- [ ] Tulis tes gagal untuk pemulihan preferensi per aktor/origin, pindah A→B→A, ALL tanpa filter tersembunyi, reset hanya origin aktif, storage error/rusak, dan saved view lama/baru.
- [x] Jalankan tes gagal, lalu implementasikan normalisasi, validasi saved view/share, pembacaan/penulisan storage yang aman, reset, dan serialisasi query. Saved view yang diterapkan menjadi sumber filter aktif, tanpa memperluas scope share.
- [x] Pastikan satu bulan terpilih tetap memasok nilai tunggal pada ringkasan dan default form; untuk banyak bulan atau semua, ringkasan saldo tidak ditampilkan.
- [x] Jalankan ulang tes terkait termasuk saved view, share, reset dan penyimpanan.

### Task 3: Kontrol periode dan filter aktif

**Files:** Create komponen dan CSS feature-local di `client/src/features/home/`; modify `client/src/features/home/ExplorerHome.jsx`, `client/src/features/explorer/components/ExplorerTable.jsx`, `client/src/features/explorer/components/ActiveFilters.css` dan `ExplorerFilters.jsx`.

**Interfaces:** Komponen menerima tahun, daftar bulan terpilih, tahun tersedia, callback perubahan, serta tampil hanya ketika satu Asal KOP dipilih; `aria-pressed` mencerminkan setiap pilihan bulan.

- [ ] Buat tes perilaku: pilih JAN+MAR, semua bulan, ubah tahun, pindah origin, ALL, reset, dan keyboard; pastikan satu sumber kebenaran dengan filter periode lama.
- [x] Implementasikan baris kompak dengan dropdown Semua tahun dan Semua/JAN–DES, responsif, memakai warna dan tipografi proyek; semua bulan dapat dipilih tanpa menggeser tabel.
- [x] Tempatkan filter aktif di bawah pencarian pada tabel; pada grafik/pivot dekat pencarian. Sembunyikan chip origin/tahun/bulan hanya ketika kontrolnya terlihat, tetap sediakan Reset semua saat hanya filter tersebut yang aktif.
- [ ] Jalankan tes frontend dan uji secara visual di desktop dan layar sempit, termasuk filter banyak dan reset.

### Task 4: Verifikasi integrasi

- [x] Jalankan test, lint, build frontend dan test backend yang relevan; jika gagal, perbaiki dan ulangi. Enam tes integrasi MySQL dalam suite server dilewati oleh environment.
- [ ] Uji browser: pilih JAN+MAR, pindah origin dan ALL lalu kembali, muat ulang, hapus filter, reset, buka saved view, grafik/pivot/ekspor, dan pastikan ringkasan hanya tampil untuk satu bulan.
- [x] Periksa diff dan status Git; catat pemeriksaan yang tidak bisa dilakukan. Jangan commit tanpa permintaan pengguna.

**Catatan verifikasi:** Pengujian browser mencakup JAN+MAR, ALL dan kembali, JAN+APR, muat ulang, dan reset pada satu origin yang tersedia. Pengujian saved view, share, dan scope bulan dilakukan melalui suite otomatis; pengujian browser dengan beberapa origin, saved view, grafik/pivot/ekspor, keyboard, dan layar sempit belum dicakup. Enam tes MySQL dilewati karena konfigurasi integrasi tidak tersedia. Suite frontend 73 lulus; backend 215 lulus, 6 dilewati; lint, build frontend, dan pemeriksaan sintaks backend lulus.
