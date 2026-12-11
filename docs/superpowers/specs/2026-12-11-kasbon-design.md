# Desain kasbon dan periode KOP

## Tujuan dan ruang lingkup

Mencatat kasbon sebagai uang muka sementara yang terhubung dengan transaksi KOP, sampai pengeluaran sebenarnya diketahui. Fitur mencakup pembuatan, daftar, rilis, koreksi, dan penghapusan kasbon, serta penyeragaman rentang periode KOP. Pengaturan rentang khusus per lokasi dan penyesuaian data lama tidak termasuk tahap ini.

## Pendekatan

- **Dipilih: satu sumber untuk data bersama.** Simpan data khusus kasbon secara terpisah dan hubungkan satu-ke-satu dengan transaksi KOP. PIC, divisi, keterangan, tanggal transaksi, lokasi, nomor referensi, dan nominal KOP dibaca dari transaksi yang terhubung; informasi khusus kasbon disimpan pada kasbon. Edit dari kedua halaman mengubah sumber yang sama. Ini menghindari salinan data yang bisa tidak selaras.
- **Alternatif: salinan di kedua tempat.** Setiap perubahan diselaraskan antara kasbon dan transaksi. Lebih mandiri, tetapi lebih rumit dan rawan berbeda; tidak dipilih.

## Periode dan nomor

- Semua lokasi memakai periode dari tanggal 29 bulan sebelumnya sampai tanggal 28 bulan laporan, termasuk kedua batas. Contoh: laporan Oktober mencakup 29 September–28 Oktober. Terapkan aturan secara menyeluruh pada alur yang menggunakan batas periode, termasuk transaksi baru dan import; tidak ada pemindahan atau pemeriksaan ulang data lama.
- Nomor kasbon berbentuk dua digit tahun, dua digit bulan laporan, dan nomor urut tiga digit, misalnya `2610001`. Urutan terpisah per Asal KOP dan bulan laporan; transaksi dengan Asal KOP sama berbagi urutan walaupun Departemen berbeda. Dua Asal KOP dapat memiliki nomor yang sama.
- Nomor aktif terkecil yang kosong digunakan lebih dulu. Nomor kasbon yang dihapus tersedia kembali; nomor lain tidak berubah.
- Jika tanggal transaksi dikoreksi hingga pindah periode, pindahkan transaksi ke KOP yang sesuai dan beri nomor kasbon yang tersedia dalam periode baru. Jika Asal KOP diubah, nomor juga harus mengikuti urutan Asal KOP tujuan.

## Membuat dan melihat kasbon

- Pada pembuatan transaksi, pilih transaksi biasa atau kasbon. Kasbon mengisi data transaksi seperti biasa, kecuali debit, kredit, dan nomor referensi; isi jumlah kasbon sebagai gantinya.
- Simpan transaksi KOP sebesar Rp0 dan data kasbon baru yang terhubung. Sebelum rilis, nominal KOP tidak dapat diedit langsung; nomor referensi belum diisi.
- Daftar menampilkan nomor urut, PIC, divisi, nomor kasbon, keterangan, tanggal dan jumlah kasbon, tanggal realisasi, nomor voucher, nominal realisasi, serta pengeluaran. Sebelum rilis, pengeluaran menampilkan jumlah kasbon; setelah rilis tampil `-`. Status sebelum dan sesudah rilis harus dapat dibedakan, termasuk jika nominal realisasi Rp0.
- Jumlah awal kasbon dapat dikoreksi. Sebelum rilis, pengeluaran mengikuti jumlah awal yang terbaru. Keterangan mengikuti transaksi KOP.

## Rilis dan koreksi

- Rilis satu kasbon setiap kali melalui halaman kasbon. Isi nominal realisasi, tanggal realisasi, dan nomor voucher yang wajib diisi. Tanggal default hari ini, dapat diubah, dan tidak boleh mendahului tanggal kasbon; aturan ini juga berlaku saat koreksi.
- Nominal realisasi boleh lebih kecil, sama, atau lebih besar dari jumlah awal, termasuk Rp0. Selisih ditangani di luar sistem; tidak membuat transaksi selisih.
- Ketika rilis, kredit transaksi KOP diperbarui sesuai realisasi dan nomor referensi menjadi nomor voucher. Tanggal transaksi KOP dan periodenya tetap mengikuti kasbon; tanggal realisasi tetap tersimpan terpisah, termasuk jika rilis terjadi setelah periode berakhir. Nominal awal tetap terlihat.
- Nomor voucher diisi manual dan boleh sama untuk beberapa kasbon; setiap kasbon tetap terhubung ke transaksi dan nominal realisasi masing-masing.
- Nominal realisasi, nomor voucher, dan tanggal realisasi dapat diedit setelah rilis. Perubahan nominal atau voucher memperbarui transaksi KOP; edit kredit atau nomor referensi transaksi KOP yang terhubung memperbarui tampilan realisasi kasbon. Data bersama yang diedit dari salah satu halaman juga berlaku di halaman lain. Jaga agar transaksi kasbon tetap merupakan pengeluaran dan nomor voucher rilis tetap terisi.

## Penghapusan dan pengamanan

- Menghapus kasbon menghapus transaksi KOP yang terhubung; menghapus transaksi KOP kasbon juga menghapus kasbonnya, sebelum atau sesudah rilis. Keduanya tidak bisa dipulihkan melalui tempat sampah transaksi biasa. Jika diperlukan lagi, buat kasbon baru. Riwayat audit dan pengamanan aplikasi tetap dipertahankan.
- Operasi yang mengubah kedua sisi harus konsisten, termasuk ketika gagal atau dilakukan bersamaan. Ikuti permission, pembatasan akses lokasi/laporan, validasi, riwayat perubahan, dan transaksi database yang berlaku. Penggunaan nomor ulang tidak boleh menghasilkan dua nomor aktif yang sama pada lokasi dan periode yang sama.
- Rincian struktur database, mekanisme penguncian, penempatan komponen, dan pengujian diserahkan kepada implementer sesuai pola proyek. Tampilan mengikuti design system yang ada.
