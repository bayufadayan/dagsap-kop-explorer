# Rancangan layar lock dengan latar dummy

## Tujuan
Saat workspace akun terkunci karena idle, tampilkan layar lock dengan latar dummy yang diblur. Jangan gunakan data transaksi atau tangkapan layar asli sebagai latar.

## Pilihan
Pilihan yang disepakati: lepas tampilan workspace akun dan bersihkan cache data aplikasi yang relevan ketika lock. Form, modal, dan perubahan yang belum disimpan hilang. Setelah password benar, muat ulang data tersimpan dari server. Alternatif menyimpan draft di server atau browser tidak dipilih.

## Perilaku
- Layar lock hanya berlaku untuk akses akun pada workspace. Share link dan mode sementara tidak menampilkan lock otomatis.
- Mode sementara tetap mempertahankan file yang hanya ada di tab. Jika pengguna kembali ke workspace setelah sesi akun terkunci, workspace meminta password sebelum dibuka.
- Aktivitas akun tetap dihitung bersama antar-tab, dan backend tetap memeriksa status lock, refresh, permission, serta password. Pengecualian mode sementara tidak membuka akses API akun yang sudah terkunci.
- Saat workspace terkunci, buang komponen, portal, state dan cache data workspace yang dikelola aplikasi; batalkan atau abaikan respons permintaan yang masih berjalan agar tidak mengisi ulang tampilan atau cache saat lock. Jangan menghapus data yang sudah tersimpan di server.
- Jangan menyimpan isi transaksi, form, atau tangkapan layar di localStorage sebagai latar atau draft.
- Setelah unlock, bangun workspace kembali dan ambil data dari server. Data baru harus sesuai permission dan sesi saat itu.
- Kontrol lock tetap dapat digunakan dengan keyboard. Bila sesi berakhir atau jaringan bermasalah, pertahankan layar aman dan tampilkan petunjuk.
- Membersihkan state, DOM dan cache aplikasi tidak menjamin penghapusan segera dari memori internal browser atau alat debugging.
- Pertahankan konfigurasi durasi idle yang sedang dipakai pengguna; jangan mengubah waktu uji coba tanpa diminta.

## Verifikasi
Periksa DOM termasuk portal saat lock, cache dan respons terlambat, form edit yang hilang, data server setelah unlock, akses API dan refresh saat lock, mode sementara dan kembali ke workspace, aktivitas antar-tab, share link, kegagalan jaringan serta keyboard.
