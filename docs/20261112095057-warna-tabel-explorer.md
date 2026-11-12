# Penegasan warna tabel Explorer

Tanggal pengerjaan: 2026-11-12

## Perubahan

Warna pada daftar transaksi AG Grid dibuat lebih tegas agar teks, batas kolom/baris, filter, angka Debet/Kredit, dan baris Saldo Awal lebih mudah dibaca. Tata letak, ukuran, struktur, serta perilaku tabel tetap sama.

## File

- `client/src/features/explorer/components/ExplorerTransactionGrid.jsx`
- `client/src/features/explorer/components/ExplorerTable.css`

## Panduan integrasi manual

Pada `ExplorerTransactionGrid.jsx`, jika menerapkan perubahan ke source lama, ganti nilai warna di objek `theme` menjadi:

```js
foregroundColor: "#26382f",
headerBackgroundColor: "#e7ece8",
headerTextColor: "#34473b",
borderColor: "#b0bdb4",
rowHoverColor: "#eef4ef",
```

Pada `ExplorerTable.css`, sesuaikan aturan warna untuk ikon filter dan state aktif, batas popup/input filter, sorotan baris Saldo Awal, warna Debet/Kredit, serta border tombol detail sesuai patch terlampir. Perubahan ini hanya untuk grid transaksi aktif dan kontrol filternya.

## Pemeriksaan

Pasangan warna diperiksa dengan `antislop-human/contrast-check.py`: teks isi `#26382f` pada putih 12.43:1, teks header `#34473b` pada `#e7ece8` 8.32:1, teks Debet/Kredit pada sorotan Saldo Awal 5.60:1 dan 5.55:1, serta border kontrol `#84948a` pada putih 3.19:1. Tidak menjalankan automated tests sesuai arahan pengguna.
