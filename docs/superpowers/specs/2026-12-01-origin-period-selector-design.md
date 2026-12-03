# Pemilih periode per Asal KOP

## Tujuan

Memudahkan pengguna memilih tahun dan satu atau beberapa bulan laporan untuk Asal KOP tertentu, serta mengingat pilihan saat berpindah tab.

## Rancangan yang disepakati

- Di bawah tab Asal KOP selain ALL tampilkan dropdown tahun dan pilihan Semua, JAN sampai DES dalam satu baris ringkas. Default: Semua tahun dan Semua bulan. Beberapa bulan dapat dipilih.
- Pilihan tahun dan bulan disimpan per Asal KOP di localStorage dan dipulihkan saat kembali ke tab itu. Pada ALL, kontrol disembunyikan dan pilihan periode per Asal KOP tidak diterapkan ke hasil ALL; data yang tersimpan tetap ada.
- Reset semua menghapus filter yang aktif dan pilihan periode untuk Asal KOP yang sedang dibuka; pilihan tersimpan untuk Asal KOP lainnya tidak dihapus.
- Pindahkan filter aktif ke kepala tampilan, dekat pencarian dan hasil. Tampil kecil, proporsional, tetap terbaca; jangan ulangi Asal KOP, tahun, atau bulan sebagai chip ketika kontrol tersebut terlihat. Filter lain tetap bisa dihapus satu per satu.
- Gaya mengikuti KOP Explorer, responsif, dan dapat digunakan dengan keyboard. Nama bulan masing-masing muncul satu kali.

## Keputusan implementasi untuk ditinjau

- Bulan merujuk ke bulan laporan, sesuai filter yang ada; memilih semua bulan setara tanpa filter bulan.
- Tabel, grafik, pivot, drilldown, ekspor, posisi transaksi, saved view, dan tautan berbagi memakai cakupan bulan yang sama. Pertahankan kompatibilitas bulan tunggal lama.
- Ringkasan saldo yang mensyaratkan satu tahun, satu bulan, dan satu Asal KOP hanya tampil ketika syarat itu terpenuhi. Jangan menjumlahkan saldo lintas bulan secara tersirat.
- Pada tampilan grafik/pivot filter aktif tetap tersedia dekat pencarian; jangan hilangkan kemampuan reset.
- localStorage merupakan preferensi lokal browser, bukan penyimpanan akses atau izin. Tangani data rusak atau penyimpanan tidak tersedia dengan fallback semua tahun/bulan.

## Batasan

Pertahankan izin dan scope aktor, filter lain, navigasi, data yang sudah ada, dan perubahan belum di-commit. Tidak ada migrasi database hanya untuk preferensi browser.
