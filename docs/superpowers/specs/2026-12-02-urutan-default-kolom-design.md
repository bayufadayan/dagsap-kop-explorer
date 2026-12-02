# Desain: Urutan Default Kolom Tabel

**Status: disetujui**

## Tujuan

Atur ulang tampilan awal tabel KOP Explorer agar kolom identitas transaksi lebih mudah dipindai. Pengguna ingin satu urutan default yang konsisten untuk tabel dan menu Atur kolom.

## Desain yang dipilih

Kolom data ditampilkan dengan urutan berikut:

1. Tanggal
2. Departemen
3. PIC
4. Divisi
5. No. Akun
6. Nama Akun
7. Keterangan
8. Reference No.
9. Debet
10. Kredit
11. Sisa Saldo
12. Saldo Excel
13. Periode
14. Asal KOP

Kolom **Detail** tetap terkunci di paling kiri. **Saldo Excel** tetap tersedia di menu Atur kolom, tetapi tidak dicentang pada tampilan default. **Nama Akun** menjadi kolom terpisah dari No. Akun dan memakai nama akun yang sudah tersimpan pada transaksi.

Nama kolom baru juga harus diterima oleh validasi backend Saved Views agar konfigurasi yang menampilkan Nama Akun bisa disimpan. Saved Views lama tidak diubah otomatis; pengaturan kolom yang sudah tersimpan tetap dihormati.

Filter header pada Nama Akun tetap aktif seperti kolom teks lain. Filter memakai snapshot nama akun transaksi yang sudah dipakai pencarian global dan menerima nilai sampai 180 karakter sesuai batas nama akun.

## Pendekatan

- **Dipilih — satu urutan bersama:** ubah definisi kolom yang dipakai tabel dan menu Atur kolom. Ini menjaga keduanya konsisten dan tidak menambah sumber urutan kedua.
- **Tidak dipilih — urutan tabel terpisah:** mempertahankan urutan lama di menu Atur kolom, tetapi memerlukan definisi urutan tambahan dan dapat membingungkan pengguna.

## Batasan

- Hanya mengubah urutan default tabel utama KOP Explorer dan urutan daftar Atur kolom.
- Tidak mengubah perilaku drag kolom, permission, atau filter yang sudah ada. Filter teks Nama Akun mengikuti pola filter kolom yang sama.
- Memperluas allowlist `columns` pada validasi Saved Views untuk menerima `account_name`; tidak mengubah bentuk payload lain.
- Memperluas validasi dan pencarian backend untuk filter `account_name`.
- Tidak mengubah data transaksi atau schema database; Nama Akun menggunakan snapshot yang sudah tersedia.
- Tidak mengubah tabel Mode Sementara yang memakai definisi kolom terpisah.

## Risiko yang diperhatikan

Label **Departemen** dan **Divisi** tetap menunjuk dua field berbeda. Kolom saldo tetap dipisah: Sisa Saldo adalah saldo berjalan, sedangkan Saldo Excel adalah nilai dari sumber yang saat ini opsional.

## Catatan implementasi

Header KOP Explorer otomatis menyediakan filter untuk kolom baru. Filter Nama Akun mengikuti filter teks yang sudah ada, memakai `account_name_snapshot`, dan menerima nilai sampai 180 karakter agar sesuai dengan batas nama akun.
