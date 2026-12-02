# Desain: Import Asal KOP via Excel

**Status: disetujui melalui permintaan langsung dan contoh file pengguna**

## Tujuan

Pengelola dapat menambahkan banyak Asal KOP sekaligus melalui Excel satu kolom dengan header `origin_location_name` seperti contoh pengguna.

## Desain

- Tambahkan **Import Excel** pada tab Asal KOP di halaman Master Data.
- Gunakan alur yang sama seperti import master lain: pilih file, periksa preview, lalu commit.
- File memakai sheet pertama dan satu kolom `origin_location_name`. Baris kosong dilewati; kolom tambahan, rumus, dan nilai Excel bermasalah ditolak.
- Maksimal 1.000 baris data. Nama mengikuti validasi master Asal KOP yang sudah ada.
- Nama yang sudah terdaftar, termasuk yang nonaktif, atau duplikat dalam file menolak seluruh file dengan nomor baris yang jelas.
- Identitas mengikuti `normalizeOrigin`: kapitalisasi dan spasi luar dinormalisasi; aksen dan spasi di tengah dipertahankan. Hasil normalisasi juga harus muat dalam kolom `normalized_name` (150 karakter).
- Commit membuat Asal KOP aktif dan riwayat `kop_origin` secara atomik. Gunakan permission `masters.manage` dan hanya izinkan akun dengan cakupan Semua Asal KOP.
- Tidak mengubah COA, Divisi, Departemen, transaksi, atau scope pengguna; tidak perlu migration.

## Pendekatan

- **Dipilih — tambah mode Asal KOP pada panel import yang sudah ada:** memakai parser, preview, dan interaksi yang konsisten tanpa membuat alur UI kedua.
- Dialog baru ditolak karena akan menggandakan interaksi dan validasi yang sudah tersedia.

## Batasan

Identitas Asal KOP mengikuti `normalizeOrigin` dan collation biner pada model `kop_origin_masters`. Data lama tidak diperbarui atau diaktifkan kembali; jika ditemukan duplikat, pengguna harus merapikan master terlebih dahulu.
