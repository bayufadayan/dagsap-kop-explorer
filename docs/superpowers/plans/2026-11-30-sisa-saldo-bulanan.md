# Sisa Saldo Bulanan Implementation Plan

> **For agentic workers:** Use `executing-plans` for inline implementation or `subagent-driven-development` for delegated implementation. Track work with the checkboxes below.

**Goal:** Tampilkan saldo berjalan hasil perhitungan aplikasi di tabel Data Explorer untuk setiap bulan laporan dan Asal KOP.

**Architecture:** Backend menghitung saldo dari transaksi aktif dalam kelompok laporan yang muncul di halaman. API tabel mengirimkan saldo hasil hitung dan statusnya. Tabel memakai kolom Sisa Saldo sebagai bawaan, dengan Saldo Excel tetap tersedia di pemilih kolom.

**Tech Stack:** Express, Sequelize, MySQL, React, AG Grid, dan `node:test`.

**Spec:** [Sisa Saldo bulanan di Data Explorer](../specs/2026-11-30-sisa-saldo-bulanan-design.md).

## Global Constraints

- Kelompokkan berdasarkan `report_id` dan `asal_kop`. Pakai tanggal transaksi untuk urutan di dalam kelompok. Terapkan saldo awal satu kali, lalu tambah debit dan kurangi kredit.
- Pertahankan saldo Excel, kontrak ekspor, ringkasan laporan, aturan import, serta permission yang berlaku. Validasi saldo antarbulan di luar cakupan tahap ini.
- Ikuti `bay-backend`, `bay-frontend`, `ponytail`, dan `DESIGN.md`. Commit saat Bayu meminta.

## Review Focus

- Saldo awal akhir bulan sebelumnya dan kemungkinan beberapa impor dalam satu periode. Uji pengelompokan di Task 1.
- Tanggal sama dan overwrite setelah import. Uji urutan sumber asli dan fallback di Task 1.
- Kebocoran saldo melalui Saved View yang hanya mencakup sebagian mutasi. Uji scope dan pencarian di Task 1.
- Nol, saldo awal kosong, dan lebih dari satu saldo awal. Uji nilai kontrak di Task 1 dan tampilan di Task 2.
- Saved View lama dan filter kolom. Uji kompatibilitas dan interaksi tabel di Task 2.

---

### Task 1: Hitung saldo bulanan pada endpoint daftar transaksi

**Files:** `server/src/features/explorer/explorer.service.js`, `server/src/features/explorer/explorer.repository.js`, `server/tests/explorerRunningBalance.test.js`.

**Interface:** `getTransactions(actor, filters)` menambahkan `running_balance` (`string | null`) dan `running_balance_status` (`calculated`, `missing_opening`, `multiple_openings`, `partial_scope`, atau `unknown_origin`) ke setiap baris. Nilai terhitung berupa string desimal dua angka di belakang koma. `reported_balance` tetap dikirim seperti sebelumnya.

- [ ] Tulis regresi untuk laporan April dengan Saldo Awal 28 Maret `100.00`, dua transaksi 1 April berurutan menurut `row_number` (debit `10.10`, kredit `3.20`), dan transaksi dari impor kedua (kredit `2.10`). Harapkan `100.00`, `110.10`, `106.90`, `104.80`. Masukkan baris overwrite dari batch lain, transaksi yang dihapus, dan Asal KOP berbeda. Pastikan provenance asli menentukan urutan, baris terhapus dilewati, dan kelompok lain dihitung sendiri. Uji fallback stabil dengan mengacak urutan input transaksi bertanggal sama tanpa provenance.
- [ ] Uji saldo awal `0.00`, saldo awal kosong atau absen, dua saldo awal aktif, dan Asal KOP kosong. Uji akses report dan Asal KOP, Saved View dengan filter tetap pada deskripsi atau tanggal, serta Saved View yang hanya membatasi laporan dan Asal KOP. Pastikan saldo tampil pada scope kelompok lengkap, disembunyikan pada scope parsial, dan konsisten untuk ID yang sama ketika pengguna mengubah pencarian, sort, atau halaman. Uji perubahan debit pada pembacaan berikutnya dan pastikan saldo Excel tetap utuh.
- [ ] Dari `server`, jalankan `node --test tests/explorerRunningBalance.test.js`. Pastikan kegagalan menunjukkan kontrak saldo yang belum tersedia.
- [ ] Gunakan `buildTransactionWhere(actor, {})` untuk membaca transaksi aktif dengan scope yang sama. Ambil histori memakai satu query kolom minimum untuk pasangan persis `report_id` dan `asal_kop` pada halaman. Gunakan `hasDetailFilters(viewFilters(actor) || {})` untuk menandai scope parsial sebelum membaca histori. Untuk Asal KOP kosong, kembalikan `unknown_origin`. Ambil halaman dan histori dalam snapshot baca yang sama agar perubahan bersamaan konsisten.
- [ ] Ambil nomor baris asli secara batch dari `import_rows`, cocokkan `transaction_id` dan `import_batch_id` dengan `origin_import_batch_id`, dan gunakan keputusan insert asli. Urutkan menurut tanggal, waktu commit batch (atau waktu pembuatan transaksi), ID batch, nomor baris sumber (jika tersedia), waktu pembuatan, lalu ID transaksi. Kunci urutan yang lengkap menjaga hasil stabil untuk sumber yang sama maupun campuran. Mulai dari tepat satu saldo awal aktif dan bernominal valid. Gunakan fungsi konversi sen yang sudah ada untuk seluruh aritmetika. Enrich hasil di `getTransactions` agar serializer detail dan pivot tetap memakai kontraknya.
- [ ] Jalankan kembali regresi, lalu `npm test`, `npm run check`, dan `npm run lint` dari `server`. Jika tersedia database uji MySQL, jalankan smoke test endpoint dengan dua kelompok dan satu share untuk memeriksa query, snapshot, dan scope.

### Task 2: Tampilkan Sisa Saldo di tabel Data Explorer

**Files:** `client/src/features/views/helper/viewsColumns.js`, `client/src/features/home/ExplorerHome.jsx`, `client/src/features/explorer/components/ExplorerTransactionGrid.jsx`, `client/src/features/explorer/components/ExplorerGridHeader.jsx` bila diperlukan, `server/src/features/views/views.validation.js`, `client/tests/savedViewsContract.test.js`, `server/tests/savedViewsContract.test.js`.

**Interface:** Kunci kolom `running_balance` berlabel `Sisa Saldo` dan dapat disimpan di konfigurasi `columns` Saved View. `reported_balance` berlabel `Saldo Excel` tetap valid pada Saved View yang sudah ada.

- [ ] Tambah regresi untuk kunci kolom baru, penyimpanan Saved View dengan kedua jenis saldo, serta tampilan `0.00` dan status tak tersedia. Jalankan tes yang diubah dari `client` dan `server` dan cek bahwa kontrak baru memicu kegagalan yang diharapkan.
- [ ] Tambah `running_balance` ke daftar kolom dan gunakan daftar bawaan yang memilihnya sebagai kolom saldo saat awal dan reset. Pakai formatter nominal yang sudah ada. Tampilkan `—` dengan alasan yang dapat dibaca pengguna untuk saldo awal kosong atau ganda, cakupan transaksi terbatas, dan Asal KOP kosong. Kunci ini tersedia untuk visibilitas kolom di Saved View, dengan sort dan filter di header dinonaktifkan. Pertahankan konfigurasi kolom eksplisit saat membuka Saved View lama.
- [ ] Jalankan `npm test`, `npm run lint`, dan `npm run build` dari `client`, serta ulangi `npm test` di `server` setelah perubahan validasi Saved View. Verifikasi tabel dengan laporan April, saldo awal Maret, dan dua halaman data. Cek nilai transaksi yang sama saat filter atau sort diganti, dua jenis saldo pada pemilih kolom, alasan `—`, dan Saved View lama. Laporkan batas pengujian browser dan MySQL bila belum dijalankan.
