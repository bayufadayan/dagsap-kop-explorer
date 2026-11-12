# Tampilan filter dan baris AG Grid

Filter kolom dibuka melalui ikon di kanan header. Panel menyediakan kondisi mengandung, tidak mengandung, sama dengan, diawali, dan diakhiri; filter dapat diterapkan atau dihapus dari panel. Ikon menandai filter yang aktif. Filter tetap digabungkan dengan filter sistem dan cakupan akses di server, serta ikut pada export dan Saved View.

Format filter versi sebelumnya yang berupa teks tetap dibaca sebagai kondisi mengandung. Untuk nominal, pemisah ribuan Indonesia dinormalisasi; kondisi sama dengan membandingkan nilai dua desimal. Nilai kosong pada kolom termasuk dalam hasil tidak mengandung.

Perataan baris diperbaiki dengan mengembalikan tinggi isi sel AG Grid dan mengatur line-height agar tombol, badge, dan teks tidak memotong garis baris. Lebar minimum kolom juga diperbesar agar label dan ikon filter terbaca.

Perubahan dalam batch ini melanjutkan migrasi AG Grid yang belum di-commit. Integrasi manual dapat memakai patch dan ZIP batch ini pada commit sebelum migrasi AG Grid. Restart server dan frontend; tidak ada migration. Lint dan build diperiksa, automated tests tidak dijalankan sesuai arahan. Interaksi dan tampilan di browser belum diverifikasi.
