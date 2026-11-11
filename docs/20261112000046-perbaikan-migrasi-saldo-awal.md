# Perbaikan migration saldo awal per file

## Masalah

`npm run db:migrate` berhenti di `20261111230000-opening-balance-per-file` dengan pesan `Cannot add foreign key constraint`. Database development memakai MySQL 8.0.30. Migration sebelumnya sudah tercatat `up`, tetapi migration ini `down`. Pemeriksaan skema menunjukkan index lama sudah terhapus, sementara kolom dan index baru belum terbentuk.

MySQL menolak `STORED` generated column yang bergantung pada `origin_import_batch_id`, karena kolom tersebut memiliki foreign key `ON UPDATE CASCADE`. Kolom kunci saldo awal tetap bisa dijaga dengan unique index pada generated column bertipe `VIRTUAL`.

## Perubahan

- Ganti `active_opening_file_key` dari `STORED` menjadi `VIRTUAL`; unique index `uq_tx_active_opening_file` tetap menegakkan satu saldo awal per file.
- Periksa index dan kolom sebelum menghapus atau menambahkan, agar migration dapat melanjutkan dari kondisi parsial yang ditinggalkan saat percobaan pertama gagal.
- Tidak ada data transaksi yang dihapus atau diubah.

## Integrasi dan verifikasi

Jalankan `npm run db:migrate` lagi dari root project. Migration akan melewati index lama yang sudah hilang, membuat kolom virtual, lalu membuat unique index. Migration cakupan Asal KOP akan berjalan setelahnya.

Pemeriksaan yang dilakukan: `node --check` pada file migration, `git diff --check`, dan pemeriksaan status serta skema database. Automated tests dan migration database tidak dijalankan.

File migration: `server/src/database/migrations/20261111230000-opening-balance-per-file.cjs`.
