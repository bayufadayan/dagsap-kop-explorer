# Pratinjau kelola akun dan akses

- Menambahkan tombol Kelola akun dan akses pada menu tools untuk pengguna dengan izin `users.permissions.manage`.
- Menambahkan halaman `/kelola-akses` berisi daftar akun contoh, tambah akun, ubah hak akses, dan aktif/nonaktif akun.
- Data contoh disimpan sementara di session storage tab. Kata sandi tidak disimpan; akun contoh tidak dapat digunakan untuk login.
- Perubahan formulir yang belum disimpan mendapat peringatan saat pengguna meninggalkan halaman.

## Integrasi

Perubahan langsung diterapkan pada frontend project. Jalankan `npm install` bila dependency belum tersedia, lalu jalankan aplikasi seperti biasa dan buka menu tools untuk mencoba halaman baru. Backend akun, autentikasi, dan penyimpanan permission belum dihubungkan.

Build frontend dijalankan dengan `npm run build --workspace=@kop/client -- --configLoader runner`. Automated test tidak dijalankan sesuai arahan.
