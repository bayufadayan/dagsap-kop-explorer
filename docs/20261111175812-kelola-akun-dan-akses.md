# Kelola akun dan akses

- Halaman Kelola Akun dan Akses membaca akun dan daftar izin dari server, serta membuat akun dan mengubah nama, username, dan izin di database.
- Izin `users.permissions.manage` digunakan untuk mengelola akun dan izin, termasuk memberikan izin tersebut kepada akun lain. Tidak ada permission baru untuk fitur ini.
- Kata sandi awal dibuat oleh pengelola, minimal 14 karakter dan maksimal 72 byte, lalu disimpan sebagai hash bcrypt. Kata sandi tidak dicatat di audit.
- Menonaktifkan akun mencabut sesi login yang ada. Server menolak permintaan berikutnya dan sesi lama tidak aktif lagi ketika akun diaktifkan kembali.
- Akun sendiri tidak dapat dinonaktifkan dan izin kelola aksesnya sendiri tidak dapat dicabut. Perubahan akun dan izin dicatat pada access audit log.
- Akun beserta izinnya dibuat atau diperbarui dalam satu transaksi database.

## Integrasi

Perubahan sudah diterapkan langsung pada frontend dan backend. Jalankan aplikasi menggunakan cara yang sudah dipakai project, login sebagai akun yang memiliki `users.permissions.manage`, lalu buka **Tools → Kelola akun dan akses**. Fitur ini memakai tabel dan permission yang sudah ada, sehingga tidak menambah migrasi atau seeder baru. Migrasi lain yang masih tertunda tetap perlu dijalankan sesuai kebutuhan lingkungan.

## Pemeriksaan

Sintaks backend, ESLint pada file yang berubah, dan build frontend berhasil. Build memberi peringatan ukuran chunk. Automated test dan pengujian alur dengan database tidak dijalankan sesuai arahan.
