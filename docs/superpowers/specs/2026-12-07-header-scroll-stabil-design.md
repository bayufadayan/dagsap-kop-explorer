# Menstabilkan auto-collapse header tabel

## Tujuan
Mencegah header tabel berganti antara ringkas dan terbuka berulang kali saat data sedikit dan tinggi halaman dekat batas scroll.

## Pendekatan
- Dipilih: pertahankan ruang halaman yang cukup ketika header menciut, sehingga perubahan tinggi header tidak memaksa posisi scroll melewati batas auto-collapse.
- Alternatif: nonaktifkan auto-collapse saat halaman pendek. Tidak dipilih karena perilakunya berbeda berdasarkan jumlah data.

## Perilaku dan batasan
- Header tetap otomatis ringkas saat melewati batas scroll dan terbuka kembali saat pengguna kembali ke atas.
- Tombol manual tetap dapat menciutkan dan membuka header; tampilan, aksesibilitas, dan reduced motion tetap dipertahankan.
- Jangan menambahkan ruang kosong yang mengganggu atau mengubah data dan perilaku tabel.
- Pastikan solusi bekerja saat data sedikit maupun banyak, termasuk perubahan tinggi layar dan isi tabel. Ukuran ruang disesuaikan dengan perubahan tinggi sebenarnya bila diperlukan.

## Verifikasi
Reproduksi kondisi halaman pendek di browser dan pastikan header tidak berulang kali berubah; periksa scroll naik/turun, tombol manual, halaman panjang, dan ukuran layar kecil. Tambahkan tes yang sesuai untuk logika baru.
