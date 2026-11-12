# Simpan transaksi manual dan master inline

Tanggal batch: 11 November 2026

## Perubahan

- Baris manual meminta **Nama akun** saat kode akun belum terdaftar. Nama akun tidak diperlukan jika kode sudah ada.
- Validasi menampilkan akun, departemen, dan PIC baru sebagai usulan pada layar review. Untuk pengguna dengan izin Kelola master, usulan otomatis ditandai untuk didaftarkan agar transaksi bisa langsung disimpan dari layar ini.
- Tombol **Simpan pilihan** membuat master yang disetujui dan menyimpan transaksi dalam satu transaksi database. Jika salah satu gagal, seluruh perubahan dibatalkan. Pembuatan master dan transaksi tetap masuk ke riwayat audit.
- Baris invalid masih harus diperbaiki atau dilewati. Master yang sudah ada tetapi nonaktif tetap perlu diaktifkan melalui Kelola master.
- Tidak ada perubahan skema database.

## File utama

- `client/src/features/explorer/components/ExplorerManualEntry.jsx` — input Nama akun dan persetujuan awal usulan master.
- `client/src/features/explorer/components/ExplorerManualEntryReview.jsx` serta CSS-nya — daftar usulan master pada tahap review.
- `server/src/features/explorer/transactionCreate.validation.js` — validasi Nama akun dan persetujuan usulan.
- `server/src/features/explorer/transactionCreate.service.js` — pembuatan master dan transaksi secara atomik.
- `server/tests/transactionCreateContract.test.js` — kontrak validasi dan review.

## Aturan akses

Pembuatan master tetap memerlukan izin `masters.manage` dan tidak tersedia untuk tautan yang dibatasi ke satu laporan. Tanpa izin tersebut, usulan master tidak bisa disimpan; pengguna masih dapat melewati baris yang terkait. Perubahan ini menghilangkan kebutuhan berpindah ke halaman Kelola master untuk membuat master baru, tanpa membuka izin global bagi pengguna yang hanya boleh membuat transaksi.

## Panduan integrasi

Patch ini berisi semua perubahan yang masih belum di-commit di workspace, termasuk batch fitur transaksi manual dan format nominal sebelumnya. Terapkan patch pada salinan bersih dari commit yang sama dengan:

```powershell
git apply --check docs/20261111122433-simpan-transaksi-dan-master-inline.patch
git apply docs/20261111122433-simpan-transaksi-dan-master-inline.patch
```

Jika patch tidak cocok karena source sudah berubah, gunakan file dalam ZIP sebagai source pengganti untuk path yang sama. Komponen manual-entry dan service transaksi manual adalah file baru pada batch ini; tidak ada fungsi lama yang perlu diganti sebagian. Pertahankan urutan validasi → review → simpan, serta validasi izin server.

## Verifikasi

- Server: 115 tes lulus; ESLint lulus; pemeriksaan sintaks untuk 117 file lulus.
- Client: 43 tes lulus; ESLint lulus; build Vite lulus memakai `--configLoader runner`.
- Build client menampilkan peringatan bundle ExcelJS di atas 500 kB. Build Vite standar juga dicoba, tetapi pemuatan konfigurasi standar diblokir sandbox saat mencoba membaca direktori di luar workspace; build dengan runner berhasil.
- `git diff --check` lulus.
