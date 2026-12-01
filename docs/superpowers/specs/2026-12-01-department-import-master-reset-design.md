# Import Departemen dan reset per master

## Tujuan

Simpan informasi Departemen dari sistem FINA untuk pencocokan dan sediakan import data Departemen baru. Sediakan reset masing-masing jenis master agar bisa diimport ulang, dengan hak akses terpisah dan perlindungan relasi.

## Pendekatan

- Departemen: tambahkan field opsional ke master `department_masters` yang sudah ada, dan import data baru dari Excel. Nama yang sudah terdaftar ditolak, tanpa memperbarui data lama; pendekatan mencocokkan dan memperbarui master lama tidak dipilih karena pengguna menginginkan alur sederhana seperti COA.
- Reset: lima permission terpisah untuk COA, Divisi, PIC Mapping, Departemen, dan Asal KOP. Alternatif satu permission untuk semua reset tidak dipilih agar hak bisa diberikan per jenis.

## Departemen

- Excel berisi `fina_department_code`, `department_name`, `fina_parent_department_code`, `parent_department_name`. `department_name` dipetakan ke nama master yang sudah ada. Tiga field FINA adalah informasi tambahan opsional; kode disimpan sebagai teks agar nol di depan tidak hilang. Parent tidak diwajibkan terdaftar dan bukan relasi hierarki yang memengaruhi transaksi.
- Keputusan implementasi: nama wajib dan tetap unik berdasarkan aturan master yang ada. Kode FINA kosong diperbolehkan dan tidak diberi aturan unik baru karena hanya informasi tambahan; import menolak nama Departemen yang sudah terdaftar atau berulang.
- Form, daftar, API dan riwayat master mendukung field tambahan, dengan izin dan validasi yang ada. Data lama, alias, PIC, dan transaksi dipertahankan.
- Import hanya membuat data baru. Jika ada duplikat dalam file atau terhadap master yang ada, tolak seluruh file dan tampilkan baris yang bermasalah. Preview dan commit memeriksa ulang, operasi atomik dan diaudit.

## Reset master

- Permission khusus per jenis: reset COA, Divisi, PIC Mapping, Departemen, dan Asal KOP; masing-masing terpisah dari permission pengelolaan master biasa. Nama teknis dan pemberian awal diputuskan dalam rencana tanpa memberi akses luas secara diam-diam.
- User memilih satu jenis master. Preview menyatakan jumlah master dan riwayat master yang akan dihapus serta hubungan yang menghalangi. Jika masih dipakai, tolak seluruh reset dan tampilkan pesan yang jelas; tidak menghapus transaksi atau master jenis lain.
- Keputusan implementasi: transaksi di Terhapus tetap dianggap memakai master karena dapat dipulihkan. Divisi yang masih dipakai PIC Mapping juga menghalangi reset; hubungan berbasis nama dan scope akses Asal KOP diperiksa sesuai data yang benar-benar ada.
- Keputusan implementasi: bila riwayat master masih dibutuhkan oleh batch import yang dapat di-rollback, reset ditolak dan preview menjelaskan batch penghalangnya. Riwayat yang masih dibutuhkan tidak boleh hilang diam-diam; penyelesaian harus menjaga alur rollback yang sudah ada.
- Setelah bebas dari hubungan penghalang dan user mengonfirmasi, hapus seluruh data dan riwayat master untuk jenis yang dipilih. Simpan catatan audit bahwa reset dilakukan tanpa menyimpan kembali isi riwayat master yang dihapus.
- Periksa ulang hak akses, dependensi dan data saat eksekusi; jika ada perubahan sejak preview, tolak dan minta preview baru. Jalankan secara atomik, termasuk perlindungan race/concurrency. Pertahankan integritas audit, impor, restore dan batas akses.

## Batasan

Tidak mengubah transaksi untuk memaksa reset. Gunakan migration untuk field dan permission sesuai pola proyek; uji pada database terisolasi, termasuk histori, konflik, akses, concurrency dan rollback. Pertahankan perubahan workspace pengguna.
