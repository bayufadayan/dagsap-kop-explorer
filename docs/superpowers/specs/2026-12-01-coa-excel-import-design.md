# Import COA baru dari Excel

## Tujuan dan cakupan

Pada halaman Master Data, ubah label tab Akun menjadi COA di frontend dan sediakan import Excel untuk menambahkan akun baru dari kolom `account_number`, `account_name`, `type`, `dr_cr`, dan `notes`.

## Pendekatan

Dipilih: import khusus data baru, dengan pemeriksaan nomor akun sebelum penyimpanan. Alternatif untuk membandingkan dan memilih update akun yang sudah ada tidak dipilih karena terlalu rumit untuk kebutuhan sekarang.

## Perilaku yang diusulkan untuk ditinjau

- Petakan `account_number` ke `accounts.code`, `account_name` ke `accounts.name`, dan tiga kolom lainnya ke field yang namanya sama. Pertahankan nama kolom database dan kontrak lama.
- File dengan nomor akun yang sama, baik berulang di dalam file maupun sudah tersimpan di database, ditolak seluruhnya; tampilkan nomor dan baris yang bermasalah agar bisa diperbaiki. Tidak ada data yang disimpan sebagian, dan tidak ada akun yang diperbarui.
- Nomor dan nama akun wajib; `type`, `dr_cr`, dan `notes` opsional sesuai validasi master akun. Nomor akun diperlakukan sebagai teks untuk menjaga kode seperti `1101-1003` dan nol di depan bila tersedia dalam file.
- Tampilkan hasil pemeriksaan sebelum penyimpanan dan hasil import setelah berhasil. Bila data berubah antara pemeriksaan dan penyimpanan, periksa lagi di server dan tolak benturan baru.
- Batasi akses sesuai permission master, gunakan transaksi database dan catat audit setiap akun baru. Data akun dan transaksi lama tetap dipertahankan.
- Ikuti pola dan identitas UI aplikasi, dengan validasi file, pesan kesalahan, serta dukungan keyboard. Format Excel dan batas ukuran mengikuti fasilitas proyek yang relevan.
