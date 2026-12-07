# Desain migrasi saldo awal untuk hosting

## Tujuan

Migration saldo awal dapat dijalankan pada database yang kompatibel dengan hosting, sambil menjaga aturan satu saldo awal aktif per batch import dan mempertahankan data yang sudah ada.

## Pendekatan

- Dipilih: kolom `active_opening_file_key` biasa yang diisi trigger sebelum insert dan update, dengan indeks unik yang sudah ada. Pola ini dipakai file SQL hosting yang pernah berhasil diimpor.
- Alternatif: isi kolom dari backend pada setiap jalur perubahan transaksi. Alternatif ini bergantung pada semua penulis data mengisi kolom dengan benar, termasuk perubahan di luar aplikasi.

## Rancangan

- Pertahankan rumus identitas saldo awal saat ini, termasuk fallback laporan dan Asal KOP untuk data lama, serta nilai NULL untuk transaksi lain dan saldo awal yang dihapus.
- Siapkan jalur database baru dan penanganan kondisi database yang sudah terpasang atau migration yang berhenti di tengah. Jangan menganggap perubahan file migration yang sudah tercatat akan dijalankan ulang.
- Pastikan kolom, kedua trigger, dan indeks unik terpasang dengan benar; periksa konflik data sebelum perubahan dan jangan menghapus data untuk membuat migration berhasil.
- Periksa nama dan isi tabel riwayat migration, versi database, izin trigger, serta struktur aktual hosting sebelum menentukan langkah untuk database yang sudah ada. Jangan mengubah database hosting sebagai bagian dari penyusunan kode.
- Pertimbangkan DDL yang dapat otomatis commit: jika ada kegagalan, kondisi parsial harus dapat dikenali dan langkah pemulihannya jelas; jangan diam-diam menghilangkan perlindungan unik.
- Jaga perilaku insert, update, soft delete, restore, dan penolakan duplikat, termasuk saat dua proses bersamaan. Pertahankan rollback migration hanya jika aman untuk data dan membersihkan trigger yang relevan.

## Verifikasi

Uji migration dan pemulihan pada database percobaan kosong dan database percobaan yang mewakili kondisi hosting; gunakan versi database yang sesuai hosting dan MySQL yang dipakai proyek. Periksa trigger, indeks unik, isi data lama, operasi saldo awal, dan perilaku bersamaan. Catat hal yang belum bisa diuji jika lingkungan tidak tersedia.
