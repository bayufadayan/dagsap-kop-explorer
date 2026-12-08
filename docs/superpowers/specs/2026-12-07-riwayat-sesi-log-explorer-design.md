# Desain Log Explorer Riwayat Sesi

## Tujuan

Membuat riwayat sesi lebih cepat dipindai dan dicari, dengan pola log explorer seperti Vercel sambil mempertahankan tampilan light Kas Operasional DEE.

## Pendekatan

- **Tampilan saja:** rapatkan daftar dan beri penanda aktivitas. Sederhana, tetapi tidak menyediakan pencarian dan filter yang diminta.
- **Log explorer (dipilih pengguna):** daftar log ringkas dengan pencarian nama akun, filter jenis aktivitas, serta rentang waktu. Filter dikerjakan di server agar mencakup semua halaman.

## Desain

- Pertahankan palet light, Manrope, permukaan putih/sage, dan aksen hijau dari `DESIGN.md`.
- Tampilkan toolbar pencarian dan filter di atas daftar: akun, aktivitas (Semua/Masuk/Terkunci/Keluar), dan waktu (Semua/Hari ini/7 hari/30 hari).
- Gunakan baris log padat: waktu di kolom kiri, penanda event, nama akun, dan nama aktivitas; pertahankan pagination setelah filter diterapkan.
- Reset halaman ke 1 ketika filter berubah. Tampilkan keadaan kosong yang membedakan belum ada log dan hasil filter kosong.
- Jangan menambahkan mode gelap, live streaming, ekspor, tabel baru, atau migration.

## Implementasi

- Perluas `GET /auth/session-events` untuk menerima pencarian akun, jenis aktivitas, dan rentang waktu bersama pagination.
- Perlakukan `%`, `_`, dan `\` sebagai karakter literal dalam pencarian nama akun.
- Gunakan query Sequelize yang sama dan hitung total setelah filter, sebelum pagination.
- Perbarui API client dan halaman React; CSS khusus tetap terpisah dan responsive.

## Verifikasi

- Jalankan lint/check server, lint/build client, dan periksa `git diff --check`.
- Jangan menambah atau menjalankan test otomatis tanpa permintaan pengguna.
