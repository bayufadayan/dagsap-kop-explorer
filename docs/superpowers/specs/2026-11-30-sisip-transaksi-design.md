# Desain sisip transaksi dengan tombol +

Status: rancangan untuk ditinjau; belum diimplementasikan. Melanjutkan commit `6752aff`.

## Tujuan dan keputusan pengguna

Pengguna ingin menambahkan transaksi tepat di sela dua baris tabel tanpa menyisipkan secara keliru ketika filter menyembunyikan transaksi di antaranya.

- Filter boleh aktif jika kedua baris benar-benar bertetangga pada histori lengkap kelompoknya.
- Kedua pengapit harus berada di laporan dan Asal KOP yang sama.
- Fitur tersedia saat sorting tanggal naik.
- Tanggal baru boleh berbeda, berada dalam rentang inklusif tanggal pengapit, dan default mengikuti baris atas.
- Posisi baru menjadi bagian urutan tersimpan dan Sisa Saldo dihitung ulang berdasarkan histori lengkap.
- Pemeriksaan diulang saat simpan; data yang berubah tidak boleh membuat sisipan berpindah diam-diam.

## Perilaku yang diusulkan

Tombol + kecil berada pada batas bawah baris atas, tanpa menambah baris data palsu. Label aksesibel: “Sisip transaksi setelah {tanggal}”. Bisa diakses dengan Tab/Enter, juga terlihat pada perangkat sentuh. Tampilan mengikuti Bootstrap, hijau KOP dan sage pada DESIGN.md.

```text
09 Apr 2026 | transaksi A | KOP Pusat
              [+]
09 Apr 2026 | transaksi B | KOP Pusat
```

Tombol hanya disediakan di antara dua baris pada halaman yang sedang tampil. Tidak ada sisipan di batas halaman, sebelum baris pertama, atau setelah baris terakhir; Tambah Transaksi biasa tetap tersedia. Ini menghindari tetangga yang tidak terlihat karena pagination.

“Bertetangga” berarti tidak ada transaksi aktif lain di antara pengapit pada histori lengkap laporan dan Asal KOP tersebut, sebelum filter tampilan diterapkan. Origin memakai normalisasi identitas `normalizeOrigin`, bukan perbandingan label mentah. Baris kelompok lain tidak menentukan saldo kelompok ini. Baris Trash tidak menghalangi celah, tetapi posisinya ikut diperhitungkan saat menggeser posisi agar pemulihan tetap deterministik.

Untuk share, jangan menafsirkan histori yang terpotong fixed filter sebagai histori lengkap. Fitur tidak tersedia jika scope share tidak dapat membuktikan kelengkapan kelompok. Izin `transactions.create`, report scope dan origin scope tetap wajib. Tidak mengirim ID, tanggal, jumlah, atau alasan rinci tentang baris tersembunyi/di luar akses ke browser.

Form memakai komponen manual yang ada, dengan mode “Sisip transaksi”. Laporan dan Asal KOP dikunci mengikuti pengapit; kolom bisnis lainnya tidak disalin otomatis. Baris baru berikutnya juga default tanggal baris atas. Boleh banyak baris mengikuti urutan input dengan tanggal tidak menurun. Keputusan hanya insert, insert_as_new, atau skip; overwrite tetap melalui alur biasa.

Tanggal wajib berada di irisan rentang pengapit dan batas bulan laporan yang sudah berlaku. Fitur ini tidak mengubah validasi tanggal laporan. Jika tanggal baris atas di luar bulan laporan (misalnya Saldo Awal bulan sebelumnya), celah tersebut belum ditawarkan agar default tanggal tetap valid. Celah setelah Saldo Awal yang bertanggal dalam bulan laporan dapat ditawarkan, tetapi tidak pernah menyisipkan sebelum Saldo Awal atau di antara saldo awal ganda yang ambigu.

Saat pengapit diedit, dihapus, tidak lagi terlihat/diakses, atau ada transaksi baru di antaranya, batalkan commit dengan 409 dan pesan “Posisi sisipan berubah. Muat ulang tabel dan pilih posisi lagi.” Jangan otomatis memilih tetangga lain. Transaksi/masters/audit parsial harus rollback. Data form boleh dipertahankan untuk disalin atau dibuka kembali.

Sesudah commit gunakan `inserted_transaction_ids[0]` dan navigasi/sorotan yang sudah ada. Jika baris baru tidak cocok dengan filter aktif, tampilkan pilihan Lihat detail/Tampilkan di tabel yang sudah ada; jangan mengubah filter otomatis. Kegagalan navigasi tidak menjadi kegagalan simpan.

## Pilihan teknis

1. Menggeser `ledger_sequence` yang sekarang: ditolak, karena auto-increment unik global akan mengganggu identitas urutan antar-laporan serta penambahan paralel.
2. Posisi pecahan dan rebalance: memungkinkan sisipan tanpa banyak update, tetapi menambah batas presisi dan jalur pemulihan yang belum diperlukan.
3. **Pilihan rancangan: posisi integer per kelompok/tanggal**, dengan lock laporan yang sudah ada. Mudah diuji dan tidak mengubah ID, nomor urut asli atau provenance Excel. Biaya: menggeser metadata posisi setelah titik sisipan dalam satu kelompok/tanggal; perlu diuji pada hari dengan banyak transaksi.

Tambahkan `ledger_position BIGINT UNSIGNED NOT NULL` melalui migrasi bertahap yang dapat dilanjutkan. Backfill dari urutan `ledger_sequence` yang sudah tersimpan; termasuk baris Trash. Indeks tidak unik pada `(report_id, transaction_date, ledger_position)`; tidak memakai uniqueness label origin mentah yang berbeda dengan normalisasi akses. Pertahankan unique auto-increment `ledger_sequence` sebagai tie-break stabil. Uang dan posisi dihitung tanpa floating point.

Urutan utama bersama untuk list, lookup posisi, pemeriksaan celah dan saldo menjadi `(transaction_date, ledger_position, ledger_sequence)`. Tanggal turun membalik ketiga kunci; sorting kolom lain mempertahankan kronologi naik sebagai tie-break. Tidak boleh ada comparator SQL/JS kedua yang tertinggal.

Di bawah lock laporan, tambah biasa/import mengambil MAX posisi dalam kelompok tanggal tujuan, termasuk Trash, lalu menambahkan sesuai urutan input. Sisipan pada tanggal baris atas mengambil posisi tepat sesudahnya; pada tanggal baris bawah mengambil posisi tepat sebelumnya; tanggal di antaranya memakai posisi kelompok tanggal tersebut. Geser posisi yang diperlukan sebanyak jumlah baris baru untuk tanggal itu. Kunci dan update baris target dengan urutan konsisten. Validasi overflow sebelum menulis.

Pergeseran posisi internal tidak mengubah versi, updated_at, fingerprint, nomor baris Excel, atau isi transaksi lama: urutan relatif transaksi lama tetap sama. Audit transaksi baru menyimpan konteks kedua pengapit dan posisi akhirnya. Pindah tanggal/origin melalui edit/overwrite harus mendapat posisi append pada kelompok tujuan; identitas/provenance tetap sama. Restore tetap memakai posisi yang telah ikut digeser. Kompensasi overwrite saat rollback import mempertahankan posisi terkini jika tanggal/origin tujuan tidak berubah; jika berubah, alokasikan append di kelompok tujuan. Jangan memulihkan ledger_position mentah dari snapshot lama. Rollback insert tetap soft-delete tanpa memadatkan posisi.

## Kontrak API dan transaksi

- Response GET `/transactions` menambahkan `meta.insert_gaps`: array `{ above_id, below_id, above_version, below_version, default_date, min_date, max_date }` hanya untuk pasangan yang memenuhi syarat, di snapshot baca yang sama dengan tabel.
- `insertion` opsional pada payload validate/commit manual: `{ above_id, below_id, above_version, below_version, view }`. `view` mengikuti schema query list yang sama (filter, page, limit, sort); backend tidak mempercayai metadata celah dari client.
- Validate hanya membaca dan mengembalikan review biasa. Commit mengunci laporan terlebih dahulu, kemudian membaca kondisi terkini melalui locking reads sebelum memeriksa ulang scope, visibility kedua pengapit, versi, adjacency lengkap, tanggal dan keputusan.
- Klien yang mengirim context palsu, beda origin/laporan, sort selain tanggal naik, page yang tidak lagi memuat pengapit, atau fixed share yang terpotong tidak dapat melakukan sisipan.
- Lock laporan yang sama dipakai import/manual/edit/trash/restore. Dua penyisip pada celah sama: satu berhasil, satu mendapat konflik posisi; pada celah berbeda satu laporan: serial, keduanya berhasil jika pengapit masih valid.
- Tidak membuat laporan baru pada jalur sisipan: pengapit wajib sudah ada.

## Batas dan verifikasi

Tidak ada dependency baru, perubahan batas tanggal laporan, edit Saldo Awal, sisipan lintas halaman, drag reorder, atau auto-commit/push. Perubahan kode belum dimulai pada tahap dokumen ini.

Wajib ada regression test untuk filter global/kolom, scope share, origin legacy, tanggal sama/berbeda, banyak input dan skip, stale anchors, rollback audit, import/manual bersamaan, edit/overwrite pindah kelompok, Trash/restore, lookup posisi dan saldo lintas pagination/sort. Gunakan database MySQL uji terpisah dan kedua service nyata, bukan hanya insert simulasi.

Tes browser memakai server, database dan akun uji terpisah dengan data sintetis. Verifikasi desktop/mobile, Tab/Enter, reduced motion, hasil tersembunyi, error setelah commit, dan filter berubah ketika request berlangsung. Sesi login browser pengguna dan database kerja tidak dibutuhkan.

## Pemeriksaan desain

Builder check independen menemukan satu pertanyaan penting: posisi saat kompensasi overwrite import kembali ke kelompok lama. Keputusan rancangan sudah ditambahkan: pertahankan posisi terkini untuk kelompok/tanggal yang sama; append jika kembali ke kelompok/tanggal berbeda, tanpa memulihkan posisi snapshot yang usang. Ini memilih hasil deterministik dan konsisten dengan edit; biayanya transaksi yang kembali ke kelompok lama tidak dijanjikan kembali ke celah lamanya.
