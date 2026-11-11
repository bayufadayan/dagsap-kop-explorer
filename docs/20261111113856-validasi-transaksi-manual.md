# Validasi transaksi manual mengikuti review Excel

## Perubahan

- Input transaksi manual memakai dua tahap: **Validasi** meminta server memeriksa tanggal, periode, nominal, master akun/departemen/PIC, dan kecocokan transaksi; tahap ini tidak menyimpan data.
- Hasil review menampilkan masalah dan status per baris. Baris baru dapat disimpan atau dilewati; duplikat dapat dilewati atau dimasukkan sebagai transaksi baru; kandidat perubahan hanya dapat ditimpa jika pengguna punya izin dan memberi alasan.
- Baris invalid dan ambigu tidak dipilih otomatis untuk dilewati. Pengguna harus memilih keputusan di setiap baris sebelum menyimpan.
- Master yang belum terdaftar diarahkan ke **Kelola master**. Setelah mendaftarkan atau mengaktifkannya, pengguna kembali ke baris yang sama dan melakukan validasi ulang. Baris bermasalah dapat diperbaiki sebelum validasi ulang atau dilewati.
- Saat **Simpan pilihan**, server menghitung ulang hasil review di dalam transaksi database. Konflik membatalkan seluruh penyimpanan; overwrite dicatat di riwayat transaksi.

## Lokasi implementasi

- UI input dan review: `client/src/features/explorer/components/ExplorerManualEntry.jsx` dan `ExplorerManualEntryReview.jsx` beserta CSS-nya.
- Tombol dan posisi form: `client/src/features/explorer/components/ExplorerTable.jsx`.
- Endpoint, skema, dan aturan validasi/simpan: `server/src/features/explorer/explorer.routes.js`, `transactionCreate.validation.js`, dan `transactionCreate.service.js`.
- Integrasi API dan invalidasi data: `client/src/features/explorer/api/explorerApi.js` dan `client/src/features/home/ExplorerHome.jsx`.
- Input baris manual pada preview Excel tetap masuk ke proses review batch yang sama.

## Integrasi manual

Source di workspace sudah terpasang. Untuk menerapkan ke checkout lain, jalankan dari root repo:

```powershell
git apply docs/20261111113856-validasi-transaksi-manual.patch
```

ZIP berisi file proyek yang berubah atau ditambahkan pada batch ini dan mempertahankan path relatif repo. Jika integrasi patch tidak tersedia, ekstrak ZIP di root repo. Untuk komponen lama, file `ExplorerTable.jsx` menyediakan implementasi parent section lengkap; komponen form dan review baru tersedia sebagai file terpisah sesuai struktur proyek. Tidak ada migrasi database atau dependency baru.

## Pemeriksaan

- `npm test -w server`: lulus, 115/115.
- `npm test -w client`: lulus, 40/40.
- `npm run lint -w server` dan `npm run lint -w client`: lulus.
- `npm run check -w server`: lulus, 117 file.
- Prettier pada file yang berubah: lulus.
- `npx vite build --configLoader runner`: lulus; Vite memberi peringatan ukuran chunk ExcelJS yang sudah terpisah.
- `git diff --check`: lulus.
