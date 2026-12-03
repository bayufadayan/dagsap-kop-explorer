# Informasi tambahan master akun

## Tujuan

Menyimpan dan mengelola informasi tambahan pada master akun tanpa mengubah fungsi transaksi dan perhitungan yang ada.

## Pendekatan yang dipilih

Gunakan migration baru untuk menambahkan kolom pada tabel `accounts`, lalu dukung pembacaan, penambahan, perubahan, dan riwayatnya di API serta halaman Master Data. Alternatif migration saja tidak dipilih karena informasi belum dapat dikelola dari aplikasi.

## Rancangan

- Pertahankan `code` dan `name` yang sudah ada sebagai nomor dan nama akun.
- Tambahkan `type` sebagai `VARCHAR(100)`, `dr_cr` sebagai `VARCHAR(20)`, dan `notes` sebagai `TEXT`; ketiganya nullable dan opsional. `type` dan `dr_cr` berupa teks bebas. Contoh `type`: Kas/Bank; contoh `dr_cr`: Dr atau Cr.
- Akun lama tetap ada dengan nilai kolom baru kosong. Input kosong dapat dikosongkan kembali; data yang tidak dikirim saat perubahan parsial tidak terhapus.
- Di Master Data akun, tampilkan informasi baru dan sediakan field pada form tambah dan ubah, mengikuti desain dan izin yang ada. Catat perubahan ketiganya di riwayat master agar dapat ditelusuri.
- Pertahankan pemeriksaan versi dan permission; impor Excel dan proses lain yang membuat atau memakai akun lama tetap kompatibel. Informasi baru belum digunakan untuk transaksi, perhitungan, atau validasi jenis akun.
- Uji migration pada database uji jika tersedia, termasuk data akun lama; uji validasi, pembuatan, perubahan, riwayat, akses, konflik versi, dan UI.
