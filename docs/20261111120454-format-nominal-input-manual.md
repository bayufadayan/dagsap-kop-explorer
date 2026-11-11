# Pemformatan nominal di input transaksi manual

## Perubahan

- Kolom **Debet** dan **Kredit** menambahkan pemisah ribuan saat diketik: `1000000` tampil sebagai `1.000.000`.
- Desimal ditampilkan dengan koma, misalnya `1.000.000,50`. Posisi kursor tetap mengikuti digit yang sedang diedit.
- Nilai berformat dikirim memakai parser nominal server yang sudah menerima titik ribuan dan koma desimal. Tidak ada perubahan pada aturan validasi atau penyimpanan.

## Lokasi

- Form dan hint nominal: `client/src/features/explorer/components/ExplorerManualEntry.jsx`.
- Formatter dan pemetaan posisi kursor: `client/src/features/explorer/helper/explorerFormat.js`.
- Tes formatter: `client/tests/explorerFormat.test.js`.

## Pemeriksaan

- `npm test -w client`: lulus, 43/43.
- `node --test tests/importParser.test.js` dari folder `server`: lulus, 8/8.
- `npm run lint -w client`: lulus.
- Prettier pada file yang berubah: lulus.
- `npx vite build --configLoader runner`: lulus. Build tetap menampilkan peringatan ukuran chunk ExcelJS di atas 500 kB.

## Integrasi

Source di workspace sudah diperbarui. Patch dan ZIP di bawah mempertahankan path repo. Karena pekerjaan transaksi manual dari batch sebelumnya masih belum di-commit, snapshot ini juga membawa perubahan batch tersebut.

```powershell
git apply docs/20261111120454-format-nominal-input-manual.patch
```

Tidak ada dependency atau migrasi database baru.
