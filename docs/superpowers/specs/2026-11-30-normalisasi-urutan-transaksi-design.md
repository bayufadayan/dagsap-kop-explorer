# Normalisasi urutan transaksi

## Tujuan dan kesepakatan

Bayu memilih urutan kronologis sebagai acuan transaksi dan Sisa Saldo, supaya pengguna mudah memahami posisi saldo serta penambahan transaksi. Untuk transaksi pada tanggal yang sama, susunan baris Excel menjadi penentu urutan dalam file. Sorting kolom tetap mengikuti nilai kolom. Satu toggle di atas tabel mengubah arah urutan tanggal. Tampilan memberi penanda ketika sorting atau susunan tanggal sumber perlu dijelaskan.

## Aturan saldo dan urutan

- Kelompok saldo tetap per Asal KOP dan tahun/bulan laporan. Saldo Awal menjadi nilai awal satu kali, termasuk jika tanggalnya berasal dari bulan sebelumnya.
- Mutasi dihitung menurut tanggal naik. Untuk tanggal sama, gunakan waktu commit import dan ID batch yang tetap, lalu nomor baris asli dalam batch, waktu pembuatan, dan ID transaksi sebagai pembeda terakhir. Urutan ini sama untuk perhitungan serta tampilan daftar transaksi.
- Transaksi manual menggunakan waktu pembuatan dan ID yang tetap sebagai fallback. Transaksi baru masuk ke posisi kronologis tanggalnya. Overwrite mempertahankan identitas dan provenance awal sehingga posisi pada tanggal yang sama tetap stabil. Perubahan tanggal dapat memindahkan posisi kronologis.
- Saldo setiap transaksi melekat pada ID-nya. Filter, sorting tampilan, dan pagination mempertahankan hasil hitung yang sama untuk data yang sama. Perubahan mutasi atau saldo awal menghitung ulang saldo setelah posisi yang terpengaruh.
- Normalisasi mempertahankan tanggal dan data sumber Excel yang tersimpan. Contoh Saldo Awal 1000, baris Excel 5 April kredit 100, lalu 3 April debit 200, menghasilkan urutan aplikasi 3 April dengan saldo 1200 dan 5 April dengan saldo 1100. Saldo akhir tetap 1100.
- Pengurutan diterapkan oleh backend sebelum pagination. Semua pembeda urutan tanggal dibalik ketika arah turun dipilih, sehingga hasilnya kebalikan dari urutan naik.

## Tampilan

Tabel baru dan aksi reset tampilan memakai tanggal naik. Saved View yang sudah tersimpan mengikuti konfigurasi sorting-nya. Satu toggle compact berada di bagian heading tabel, dengan label arah tanggal saat aktif. Saat sorting kolom lain aktif, toggle kembali ke tanggal naik pada klik pertama. Klik berikutnya membalik arah tanggal. Toggle dan header Tanggal memakai state sorting yang sama.

Sorting nominal dan teks bekerja seperti sebelumnya. Jika sorting selain tanggal naik aktif, tampilkan informasi ringan di atas tabel bahwa Sisa Saldo mengikuti urutan tanggal naik. Kontrol ini menggunakan warna, font, ukuran, dan focus state yang sudah ada di Data Explorer, mengikuti frontend-design, bay-frontend, dan DESIGN.md.

Jika transaksi aktif dalam satu file menunjukkan tanggal menurun menurut nomor baris sumber, tampilkan penanda bahwa urutan tanggal berbeda dari Excel dan sudah ditampilkan secara kronologis. Deteksi memakai provenance yang dapat dibuktikan. Data lama tanpa nomor baris tidak diberi penanda rekaan. Penanda hanya diterbitkan untuk kelompok yang dapat dibaca lengkap dalam scope pengguna, mengikuti perlindungan saldo pada share terbatas.

## Pendekatan

Perbaikan memakai nomor baris import dan identitas batch yang sudah tersimpan sebagai pembeda untuk tanggal sama. Query tabel dan perhitungan saldo memakai satu aturan yang konsisten. Kolom sequence baru belum dibutuhkan untuk perilaku yang disepakati. Nomor baris sumber dapat diproyeksikan lewat query yang terikat ke transaction ID, batch asal, dan keputusan insert asli, sehingga overwrite berikutnya tidak mengganti posisi sumber.

Alternatif mengikuti susunan Excel sebagai urutan utama telah dibahas. Bayu memilih normalisasi kronologis agar kasus tanggal mundur tetap mudah dipahami dan penambahan transaksi mengikuti tanggal.

## Batas dan verifikasi

Fokus pada tabel resmi Data Explorer dan perhitungan Sisa Saldo. Pemakai repository yang sama, seperti drilldown pivot, harus tetap kompatibel. Format ekspor dan workspace Excel sementara memiliki kontrak sendiri dan perubahan lebih lanjut dibahas terpisah.

Uji UUID yang bertentangan dengan nomor baris, tanggal mundur dalam satu file, beberapa import pada tanggal sama, overwrite, transaksi manual, fallback data lama, arah naik/turun, batas halaman, filter, Saved View lama, serta scope terbatas. Verifikasi query dan urutannya pada MySQL uji, lalu interaksi toggle dan penanda di browser.
