# Rancangan lock sesi setelah idle

## Tujuan dan cakupan
Akun login terkunci setelah 10 menit tanpa aktivitas pengguna di semua tab yang berbagi sesi browser, dengan toleransi 5 detik untuk pengiriman aktivitas. Share link dan mode tanpa akun tidak ikut terkunci. Lock menjaga pekerjaan yang belum disimpan selama tab tetap terbuka.

## Pendekatan
- Dipilih: frontend mendeteksi aktivitas dan berkoordinasi antar-tab; backend mencatat batas idle dan menolak akses sesi terkunci sampai password akun yang sama diverifikasi.
- Alternatif lock hanya di frontend dengan localStorage lebih sederhana, tetapi statusnya bisa dilewati dengan refresh atau manipulasi browser.

## Perilaku
- Aktivitas nyata (mouse, klik, keyboard, sentuhan, scroll) di salah satu tab akun memperbarui aktivitas sesi bersama, dengan pembatasan frekuensi komunikasi tanpa mengunci sebelum 10 menit sejak aktivitas terakhir. Polling, refresh token, dan permintaan otomatis bukan aktivitas pengguna.
- Setelah 10 menit tanpa aktivitas, seluruh tab akun menampilkan layar lock yang menutupi data dan menghalangi interaksi serta fokus pada konten di belakangnya. UI yang sedang terbuka, termasuk modal dan form edit, tetap dipertahankan dalam memori tab.
- Server memeriksa idle berdasarkan waktu server dan memastikan refresh sesi maupun permintaan API biasa tidak melewati lock, termasuk setelah reload, tab baru, timer tab tertunda, atau komputer bangun dari sleep. Mekanisme aktivitas tidak boleh membuka sesi yang telah terkunci.
- Pengguna membuka lock dengan password akun saat ini; verifikasi dan pembatasan percobaan dilakukan di backend, dengan CSRF dan pengecekan status akun/sesi. Password salah tidak membuka lock; status dibagikan antar-tab.
- Sesi yang sudah kedaluwarsa, dicabut, akun dinonaktifkan, atau password berubah tetap mengikuti kebijakan sesi yang ada dan meminta login kembali. Kegagalan koneksi tidak membuka lock.
- Reload atau penutupan tab dapat menghilangkan isi edit yang belum tersimpan. Tidak menyimpan password atau isi transaksi/form di localStorage; penyimpanan browser hanya untuk koordinasi aktivitas dan status non-rahasia.
- Jika koneksi terputus, status server menjadi penentu ketika tersambung kembali; tunjukkan masalah koneksi dan jangan berpura-pura berhasil membuka lock.

## Verifikasi
Uji idle dan aktivitas lintas tab, tab yang disuspensi/sleep, refresh dan tab baru, akses API dan refresh token saat terkunci, password salah/benar serta pembatasan percobaan, sesi kedaluwarsa/dicabut, share link, gangguan jaringan, modal yang tetap berisi data, dan akses keyboard.
