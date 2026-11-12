# Dukungan XLS/XLSX dan Depo/Cabang — Tahap 1

Tanggal batch: 11 November 2026

## Cakupan yang diterapkan

- Preview dan validasi resmi menerima file `.xlsx` dan `.xls`.
- Pencarian header mencakup 30 baris pertama. Sheet bernama `KOP` diprioritaskan jika memiliki seluruh kolom wajib; jika tidak, aplikasi memilih sheet dengan kecocokan header terbanyak.
- Header dengan variasi seperti `Dept.`, `No. Akun`, `Debet (Rp)`, `Kredit (Rp)`, dan `Saldo (Rp)` dipetakan ke kolom standar yang sudah ada.
- `Depo/Cabang` ditambahkan sebagai kolom opsional. Jika tidak tersedia di file, nilainya dibiarkan kosong dan tersimpan sebagai `NULL`.
- Nilai Depo/Cabang dapat dilihat, dicari, diedit, dimasukkan manual, diekspor, dan dipulihkan lewat rollback.
- Penyesuaian pengenalan khusus `No.Pol` dan `No. Voucher` tetap di tahap berikutnya.

## Integrasi pada lingkungan aplikasi

1. Pasang dependency dari lockfile dengan `npm ci`.
2. Jalankan migrasi database dengan `npm run db:migrate`. Migrasi menambah kolom nullable `transactions.depo_cabang`.
3. Build dan deploy client serta server seperti alur rilis aplikasi yang sudah berlaku.
4. Pilih file Excel. Aplikasi mendeteksi sheet dan header otomatis; periksa mapping dan nilai Depo/Cabang di preview sebelum menjalankan validasi resmi.
5. Jika file tidak punya kolom Depo/Cabang, lanjutkan seperti biasa; data tersebut tidak membuat validasi gagal.

## Pemeriksaan

- Pemeriksaan sintaks server: lulus.
- ESLint client dan server pada file yang berubah: lulus.
- Prettier pada file kode yang berubah: lulus.
- Build production client: lulus dengan peringatan ukuran chunk dari Vite.
- Automated test tidak dijalankan sesuai arahan.
- Migrasi database belum dijalankan di database aktif.

File `.patch`, `.diff`, dan `.zip` untuk batch ini disediakan bersama catatan ini.
