# PIC otomatis saat impor Excel

## Tujuan

Mempermudah impor transaksi: PIC yang belum ada tidak perlu dicentang atau disetujui satu per satu. Perubahan hanya berlaku untuk impor Excel resmi yang menyimpan transaksi ke database.

## Pilihan pendekatan

- Membuat PIC saat pemeriksaan file akan meninggalkan master bila impor dibatalkan.
- **Pilihan yang disepakati:** membuat PIC saat impor disimpan, bersama transaksi yang memerlukannya. Bila impor gagal atau dibatalkan, PIC baru tidak tertinggal.

## Perilaku

- Pengguna dengan izin impor dapat membuat PIC baru melalui impor tanpa izin kelola master; pengecualian ini tidak memberi izin untuk membuat atau mengubah master lain.
- Cocokkan PIC menggunakan nama yang dinormalisasi dan divisi. Nama yang sama di divisi berbeda merupakan mapping berbeda. Gunakan PIC yang sudah ada; jangan otomatis mengaktifkan PIC nonaktif.
- Divisi tetap harus aktif atau dibuat sesuai aturan persetujuan dan permission yang berlaku saat ini. PIC kosong tetap mengikuti validasi impor yang berlaku.
- Buat hanya PIC yang diperlukan oleh baris yang benar-benar ditulis; baris dilewati atau ditolak tidak membuat PIC.
- Pembuatan PIC, transaksi dan catatan riwayat berlangsung dalam transaksi database yang sama. Jaga validasi, cakupan akses, penanganan data duplikat dan perilaku rollback impor.
- Tahap pemeriksaan tidak lagi meminta persetujuan PIC baru, tetapi tetap menyampaikan secara ringkas jika ada PIC yang akan ditambahkan otomatis. Persetujuan master lainnya tidak berubah.

## Verifikasi

Uji PIC baru dan yang sudah ada, nama sama pada divisi berbeda, PIC nonaktif, pengguna impor tanpa izin kelola master, baris dilewati, kegagalan dan rollback, serta impor bersamaan. Jalankan tes backend dan frontend yang relevan, lint dan build; uji MySQL terisolasi jika tersedia.
