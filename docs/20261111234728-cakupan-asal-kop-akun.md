# Cakupan Asal KOP per akun

Halaman Kelola Akun dan Akses memiliki pilihan semua Asal KOP atau satu atau beberapa Asal KOP, terpisah dari izin tindakan. Pilihan dapat ditambahkan jika belum ada transaksi untuk Asal KOP tersebut. Akun lama dan akun baru yang memilih semua memiliki cakupan seluruh Asal KOP, termasuk data yang belum diisi asalnya.

Server menerapkan cakupan pada tabel, ringkasan, grafik, pivot, ekspor, detail, riwayat, tambah dan edit transaksi, tempat sampah, validasi dan commit impor, serta rollback. Tautan berbagi mengikuti cakupan dan izin pembuat yang terbatas. Pengelola dengan cakupan terbatas tidak dapat memperluas cakupan sendiri atau mengelola akun di luar cakupannya.

Master masih bersama: akun terbatas yang memiliki izin kelola master dapat menambah master, tetapi perubahan pada master yang sudah ada hanya tersedia bagi akun bercakupan semua, sesuai keputusan pengguna.

Perubahan diterapkan langsung pada halaman akses, form transaksi/impor, layanan autentikasi dan fitur Explorer/impor server. Jalankan `npm run db:migrate` untuk migration `20261111234000-add-user-origin-scope.cjs` dan mulai ulang frontend serta backend. Migration belum dijalankan. Tidak perlu seed permission baru.
