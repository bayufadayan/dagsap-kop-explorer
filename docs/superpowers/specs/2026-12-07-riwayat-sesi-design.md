# Rancangan riwayat sesi

## Tujuan

Pengelola yang diberi izin dapat melihat kapan akun berhasil masuk, terkunci karena idle, dan keluar secara manual. Log dipakai untuk melihat siklus sesi akun tanpa merekam aktivitas normal pengguna.

## Pendekatan

- Dipilih: catat event `auth.login`, `auth.lock`, dan `auth.logout` di tabel audit yang sudah ada. Satu lock dicatat sekali per siklus idle, termasuk saat beberapa tab mendeteksinya bersamaan.
- Alternatif: menghitung login, lock, dan logout dari baris sesi yang sudah ada. Ini lebih sedikit menulis data, tetapi lock hanya berupa perkiraan dan logout tidak bisa dibedakan dari pencabutan akses.
- Tambahkan permission akun `sessions.view`, yang tidak dapat diberikan ke tautan share. Menu **Riwayat Sesi** berada di ikon Settings → **Pengelolaan**.

## Cakupan

- Catat login yang berhasil, bukan percobaan login gagal.
- Catat setiap lock akun; unlock tidak perlu menjadi event tersendiri.
- Catat logout yang dilakukan pengguna. Pencabutan sesi oleh admin tetap dibedakan sebagai tindakan akses.
- Tampilkan waktu event dan nama akun. Simpan waktu dari server dan tampilkan dalam format lokal Indonesia.
- Riwayat mulai sejak fitur dirilis; lock lama tidak dapat direkonstruksi.
- Jangan catat pointer, keyboard, aktivitas biasa, mode sementara, atau sesi tautan share.

## Keputusan implementasi

- Gunakan `access_audit_logs` dan model sesi yang sudah ada; jangan membuat tabel event baru.
- Deduplicasi event lock per siklus berdasarkan aktivitas sesi terakhir agar tab bersamaan tidak membuat catatan ganda.
- Simpan event lock sebelum server mengembalikan `423` lewat API terlindungi, refresh, atau aktivitas; commit event sebelum mengirim respons terkunci.
- Pemeriksaan status di mode sementara bersifat baca-saja. Pemeriksaan saat kembali ke workspace mencatat lock yang masih aktif.
- Update `last_login_at`, pembuatan sesi, dan event login berhasil dilakukan dalam satu transaksi.
- Batasi endpoint dengan `sessions.view`; muat permission melalui seed permission yang sudah ada.
- Gunakan daftar dengan pagination supaya riwayat dapat bertambah tanpa memuat seluruhnya sekaligus.

## Verifikasi

Periksa login berhasil dan gagal, transaksi login, lock melalui status/aktivitas/refresh/API terlindungi, satu lock yang terdeteksi beberapa tab, lock ulang setelah unlock, status baca-saja di mode sementara, logout manual, pencabutan oleh admin, izin `sessions.view`, penolakan akses tanpa izin, serta pengecualian share.
