# Reset data transaksi

## Tujuan

Administrator dapat membersihkan data transaksi secara permanen untuk mengulang input dan import selama pengembangan, dengan pilihan seluruh data, satu Asal KOP, atau satu Asal KOP dan periode laporan. Master dan akun tetap tersedia. Bayu menyetujui penyimpanan catatan pelaksanaan reset untuk penelusuran masalah.

## Cakupan dan permission

| Permission | Cakupan |
| --- | --- |
| `transactions.reset.period` | Satu Asal KOP dan tahun/bulan laporan |
| `transactions.reset.origin` | Seluruh periode pada satu Asal KOP |
| `transactions.reset.all` | Seluruh data transaksi |

Ketiga permission berdiri sendiri dan mengikuti pengelolaan permission akun yang sudah ada. Administrator pelaksana harus login dan memiliki permission untuk cakupan yang dipilih. Permission reset tidak dapat diberikan ke share link. Backend tetap memeriksa scope Asal KOP. Reset seluruh data mensyaratkan akses seluruh Asal KOP.

Periode memakai tahun dan bulan pada laporan, termasuk saldo awal yang tanggalnya berada pada bulan sebelumnya. Identitas Asal KOP mengikuti normalisasi yang sudah dipakai master dan permission untuk menangani variasi kapitalisasi serta spasi pada data lama.

## Data yang dibersihkan

- Transaksi aktif, saldo awal, dan transaksi di Trash dalam cakupan.
- Seluruh revisi transaksi tersebut, termasuk edit, overwrite, penghapusan, pemulihan, dan rollback.
- Batch import dalam cakupan beserta baris mentah, hasil normalisasi, review, keputusan, rekonsiliasi, dan riwayat rollback yang tersimpan di dalamnya.
- Draft serta batch gagal atau dibatalkan yang identitas cakupannya sudah diketahui.

Reset semua mencakup draft tanpa Asal KOP atau laporan. Reset per Asal KOP mencakup draft yang memiliki Asal KOP tersebut meskipun laporannya belum diketahui. Reset per bulan mencakup draft yang laporannya sudah diketahui. Draft tanpa identitas bulan tidak ditebak dari tanggal atau nama file. Preview menjelaskan batas ini.

Setelah reset, transaksi dapat diinput dan file dapat diimpor ulang dengan aturan import yang berlaku.

## Data yang dipertahankan

Master akun, divisi, PIC, Departemen, dan Asal KOP beserta riwayatnya tetap tersedia. Akun pengguna, permission, share link, sesi, dan Saved View tetap tersedia. Identitas laporan tahun/bulan dipertahankan agar referensi share link tetap valid. Laporan kosong dapat menerima import baru.

Riwayat master yang merujuk ke baris atau batch import yang dihapus harus dilepas tautan import-nya dalam transaction yang sama. Isi riwayat dan versi master tetap tersimpan. Snapshot transaksi yang ada pada riwayat transaksi dibersihkan bersama revisinya.

Referensi lintas cakupan diperiksa sebelum eksekusi. Reset tidak boleh memperluas pilihan pengguna untuk menghapus transaksi, master, atau batch lain. Jika batch di luar cakupan memiliki referensi ke transaksi yang akan dihapus, implementasi harus membersihkan referensi yang dibutuhkan tanpa merusak riwayat di luar cakupan. Jika keadaan data tidak dapat ditangani konsisten, preview menyebut konflik dan eksekusi ditolak sebelum penghapusan.

## Pengalaman pengguna

Administrator membuka aksi Reset Data Transaksi, memilih salah satu dari tiga cakupan, lalu mendapat preview hasil pembacaan server. Preview menampilkan Asal KOP, tahun/bulan bila dipilih, jumlah transaksi aktif dan Trash, revisi, batch, serta draft yang akan dibersihkan.

Pengguna mengetik `RESET` untuk mengonfirmasi penghapusan permanen. Backend memvalidasi ulang permission, scope, dan target sebelum menjalankan reset. Jika data berubah sejak preview, pengguna harus memuat preview terbaru sebelum mengonfirmasi lagi. Hasil selesai menampilkan jumlah yang benar-benar dihapus dan identitas catatan pelaksanaan. Explorer dan riwayat import dimuat ulang.

## Konsistensi eksekusi

Gunakan transaction database dan urutan lock yang kompatibel dengan import, edit, dan rollback saat ini. Operasi yang bersamaan tidak boleh menghasilkan reset sebagian atau menyisipkan transaksi ke target yang sudah dikonfirmasi secara diam-diam. Draft import yang sedang diproses perlu ditangani dengan hasil konflik yang dapat dicoba kembali setelah proses selesai.

Urutan pembersihan mengikuti foreign key, termasuk referensi kompensasi revisi, riwayat master, baris import, dan batch. Pertahankan pemeriksaan foreign key. Kegagalan di tengah eksekusi mengembalikan seluruh penghapusan melalui rollback.

## Catatan pelaksanaan reset

Gunakan mekanisme audit yang sudah ada jika mendukung kebutuhan ini. Simpan identitas permintaan, akun dan nama pelaksana, waktu mulai dan selesai, cakupan, jumlah data, serta hasil pelaksanaan. Catatan memuat ringkasan tanpa menyimpan ulang detail transaksi yang telah dihapus.

Catatan keberhasilan harus konsisten dengan commit penghapusan. Catatan kegagalan disimpan setelah rollback sehingga tetap bisa dibaca. Eksekusi yang berhenti sebelum hasil akhirnya diketahui harus dapat dikenali sebagai belum selesai, tanpa menyatakan penghapusan sukses. Tampilan catatan mengikuti permission audit yang sesuai, dan tidak membocorkan scope milik akun lain.

## Pendekatan

Pembersihan langsung melalui aplikasi dipilih untuk mendukung tiga cakupan dan pengaturan permission yang diminta Bayu. Penerapannya memakai service dan transaction database dalam struktur backend saat ini. Perintah reset database penuh memerlukan setup ulang master dan akun. Penghapusan ke Trash menyisakan data dan riwayat yang ingin dibersihkan Bayu.

## Keputusan teknis yang diusulkan

- Pertahankan identitas laporan, master, riwayat master, dan konfigurasi akses sambil melepas referensi import yang dihapus.
- Jelaskan draft yang belum memiliki bulan di preview. Reset periode hanya memilih data dengan identitas periode yang dapat dibuktikan.
- Simpan hasil reset dan kegagalan menggunakan fasilitas audit yang tersedia, dengan identitas permintaan untuk penelusuran.
- Tampilkan fitur berdasarkan permission. Tidak menambahkan pembatasan environment khusus karena Bayu meminta kontrol melalui permission administrator.

## Verifikasi

Uji ketiga cakupan dan permission yang berdiri sendiri, penolakan share link dan scope salah, normalisasi Asal KOP, saldo awal bertanggal bulan sebelumnya, transaksi Trash, import ulang, draft tanpa identitas periode, serta referensi silang antarbatch.

Uji master dan akun tetap tersedia, preview kedaluwarsa, konflik import bersamaan, rollback kegagalan di tengah eksekusi, audit sukses dan gagal, serta perlindungan audit lintas scope. Verifikasi foreign key dan transaction pada database uji MySQL. Laporan implementasi membedakan tes unit atau mock, MySQL langsung, dan pengujian browser.
