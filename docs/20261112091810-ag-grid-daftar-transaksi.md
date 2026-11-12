# AG Grid Community untuk daftar transaksi

Daftar transaksi menggunakan AG Grid Community dengan warna, format nominal, tombol detail, penanda impor, dan penanda saldo awal mengikuti tabel sebelumnya. Kolom dapat diubah lebar dan urutannya; posisi dan lebar dipertahankan selama halaman Explorer terbuka, termasuk saat pindah halaman. Pilihan kolom pada Saved View tetap memakai mekanisme yang sudah ada.

Pagination dan sorting tetap memakai server. Filter dan export tetap memakai alur aplikasi yang sudah ada, sehingga tidak terbatas pada 20 baris yang sedang terlihat. Pengurutan, lebar, dan urutan kolom baru tidak otomatis disimpan ke Saved View.

File terkait: `client/src/features/explorer/components/ExplorerTable.jsx`, `ExplorerTransactionGrid.jsx`, `ExplorerTable.css`, `client/package.json`, dan `package-lock.json`. Untuk integrasi manual, pasang dependency sesuai lockfile, tambahkan komponen grid dan aturan CSS, lalu ganti elemen tabel pada `ExplorerTable` dengan `ExplorerTransactionGrid`. Tidak ada migration.

Verifikasi: build frontend dan lint pada komponen terkait. Automated tests tidak dijalankan sesuai arahan. Pemeriksaan visual dan interaksi di browser belum dilakukan.
