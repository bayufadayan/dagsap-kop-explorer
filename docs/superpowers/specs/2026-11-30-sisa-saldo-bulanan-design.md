# Sisa Saldo bulanan di Data Explorer

Kolom utama Sisa Saldo menampilkan saldo berjalan yang dihitung aplikasi untuk setiap transaksi. Pengguna memakai angka ini untuk melihat posisi kas pada periode laporan yang sedang dibuka.

## Perilaku

- Kelompokkan transaksi berdasarkan bulan laporan yang ditetapkan saat import dan Asal KOP. Tanggal tetap mengikuti data sumber. Contohnya, saldo awal bertanggal 28 atau 31 Maret tetap menjadi saldo awal laporan April jika barisnya tercatat di laporan April.
- Mulai dari nominal pada satu baris Saldo Awal yang valid. Setiap transaksi aktif menambah debit dan mengurangi kredit. Baris Saldo Awal menetapkan nilai awal satu kali.
- Urutkan perhitungan menurut tanggal transaksi dengan urutan tetap untuk transaksi bertanggal sama. Gunakan urutan baris sumber jika dapat ditelusuri. Untuk transaksi lainnya, gunakan urutan yang stabil agar hasil konsisten.
- Filter biasa, pengurutan tabel, dan perpindahan halaman tetap menampilkan saldo yang sama pada transaksi yang sama. Perhitungan mencakup satu periode dalam cakupan akses pengguna. Untuk akses yang hanya mengizinkan sebagian transaksi dalam kelompok, sembunyikan saldo berjalan agar pengguna tidak dapat menyimpulkan nilai mutasi yang tersembunyi.
- Jika saldo awal valid tidak tersedia atau ada lebih dari satu baris saldo awal, tampilkan `—` dan alasan yang sesuai. Saldo awal bernilai nol tetap valid.
- Simpan saldo dari Excel sebagai data sumber. Data Explorer memakai hasil hitung sebagai kolom utama. Validasi antarbulan, perubahan aturan import, pemilihan saldo awal dari beberapa file, dan penyesuaian format ekspor ditangani di luar tahap ini.

## Pendekatan

Perhitungan per file bisa mengikuti urutan Excel dan menangani saldo awal yang berbeda, tetapi menghasilkan beberapa rangkaian saldo dalam satu bulan. Bayu memilih satu rangkaian per periode laporan dan Asal KOP.

Backend menghitung saldo saat data dibaca dengan transaksi aktif dan aritmetika desimal yang presisi. Hasil dikirim sebagai nilai terpisah dari saldo Excel. Pendekatan ini menjaga hasil tetap aktual sesudah transaksi ditambah, dikoreksi, atau dipulihkan. Menyimpan saldo hitung di tiap baris memerlukan hitung ulang untuk transaksi setelah setiap perubahan dan menambah pekerjaan sinkronisasi.

Verifikasi mencakup saldo awal dari bulan sebelumnya, beberapa transaksi pada satu tanggal, saldo awal nol, saldo awal kosong atau ganda, beberapa impor yang memakai satu saldo awal, pengaruh edit transaksi, filter dan pagination, serta akses yang tidak mencakup seluruh mutasi.
