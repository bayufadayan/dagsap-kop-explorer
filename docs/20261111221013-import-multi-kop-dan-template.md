# Import multi-KOP, Depo/Cabang, dan template Excel

## Perubahan

- Preview sementara dan import resmi memilih bulan/tahun dari tanggal transaksi terbanyak. Saldo awal tidak dihitung; hasil seri atau tanggal tidak terbaca meminta pilihan manual.
- Tanggal import divalidasi dari tanggal 28 bulan sebelumnya sampai hari terakhir bulan laporan. Input langsung di daftar transaksi tetap menggunakan aturan tanggalnya sendiri.
- Master Depo/Cabang tersedia pada Master Data, dengan nama alternatif. Nilai dari Excel dicocokkan ke master; nilai yang belum dikenal atau ambigu dipilih pengguna.
- Preview import mendukung pengisian semua Depo/Cabang yang kosong, penggantian setiap baris, pemetaan nama yang sama sekaligus, dan penambahan master bagi pengguna berizin.
- Asal KOP dipilih untuk setiap import, terpisah dari Depo/Cabang per baris. Nama file dapat memberi saran yang harus dipilih pengguna; tanpa saran pengguna mengisi sendiri.
- Transaksi dan batch menyimpan Asal KOP. Saldo awal dan pencocokan transaksi dipisahkan berdasarkan Asal KOP dan bulan laporan. Data lama tetap tanpa Asal KOP; kemiripan dengan data tersebut ditandai ambigu untuk diperiksa.
- Daftar transaksi menyediakan filter Asal KOP dan Depo/Cabang. Ringkasan Debet/Kredit ditampilkan hanya ketika tahun, bulan, dan satu Asal KOP dipilih; pilihan Semua menyembunyikan ringkasan.
- Tombol unduh menawarkan template dan ekspor. Template memuat sheet Info dan sheet KOP kosong dengan header standar; ekspor mengambil seluruh hasil filter hingga batas baris Excel.

## Integrasi

1. Jalankan `npm run db:migrate` untuk menambahkan master Depo/Cabang, Asal KOP, dan pembatas saldo awal per Asal KOP. Migrasi belum dijalankan pada database aktif.
2. Restart server dan frontend sesuai cara menjalankan project.
3. Tambahkan nama Depo/Cabang dan alias melalui Master Data atau tombol tambah master pada preview import, lalu pilih Asal KOP saat import.
4. Periksa baris yang Depo/Cabang-nya belum dikenali, dan tinjau kecocokan dengan data lama yang belum memiliki Asal KOP sebelum menyimpan.

Migrasi turun akan menolak rollback setelah data Asal KOP atau master Depo/Cabang digunakan agar data tersebut tidak hilang. Data lama tidak otomatis ditetapkan Asal KOP-nya.

## Pemeriksaan

Automated test tidak dijalankan sesuai arahan. Migrasi dan alur import menggunakan database aktif belum dijalankan; tinjau hasil build, lint, dan pemeriksaan sintaks pada laporan pengerjaan.
