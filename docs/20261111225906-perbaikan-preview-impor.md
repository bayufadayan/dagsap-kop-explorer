# Perbaikan preview impor

- Tombol validasi server selalu terlihat dengan petunjuk jika belum tersedia.
- Baris bermasalah dapat disaring, diperbaiki, atau dilewati sebelum validasi. Pilihan dikirim ke server dan dicatat pada ringkasan batch; data mentah Excel tetap tersimpan pada baris yang diimpor.
- Baris dengan saldo valid dapat dipilih sebagai saldo awal file. Saldo awal disimpan per batch impor; ringkasan saldo disembunyikan jika sumber datanya lebih dari satu batch.
- Baris Grand Total yang aman dikenali digunakan sebagai rekap; baris lain dapat dilewati secara eksplisit.

## Integrasi

Perubahan sudah diterapkan langsung di project. Jalankan `npm run db:migrate` pada database tujuan sebelum menggunakan perubahan ini, lalu mulai ulang backend dan frontend. Migration baru: `server/src/database/migrations/20261111230000-opening-balance-per-file.cjs`. Tidak perlu seed ulang. Migration belum dijalankan oleh Codex.

Perubahan terkait berada di `client/src/features/imports`, `server/src/features/imports`, dan `server/src/features/explorer`. Pilihan impor diperiksa ulang di server; tetap tinjau hasil validasi sebelum menyimpan.
