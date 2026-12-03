# Normalisasi Urutan Transaksi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan inline. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Selaraskan urutan kronologis tabel dengan perhitungan Sisa Saldo menggunakan nomor baris Excel untuk tanggal yang sama.

**Architecture:** Proyeksikan provenance baris sumber dalam query transaksi, kemudian gunakan satu aturan pengurutan untuk SQL dan perhitungan saldo. Tambahkan toggle arah tanggal dan penanda konteks sorting pada heading tabel resmi.

**Tech Stack:** Express, Sequelize, MySQL, React, AG Grid, Bootstrap, dan node:test.

**Spec:** [Normalisasi urutan transaksi](../specs/2026-11-30-normalisasi-urutan-transaksi-design.md).

## Global Constraints

- Kelompok saldo per Asal KOP dan tahun/bulan laporan. Saldo Awal menjadi nilai awal satu kali.
- Urutan dasar tanggal naik, waktu commit import atau waktu pembuatan transaksi, ID batch, row_number sumber, created_at, dan ID transaksi. Terapkan urutan sebelum LIMIT/OFFSET. Arah turun membalik seluruh pembeda.
- Pertahankan data Excel, identitas overwrite, permission, scope data, transaksi database, dan audit. Gunakan provenance asal dari keputusan insert atau insert_as_new yang sesuai origin_import_batch_id.
- Saved View lama mempertahankan sorting eksplisitnya. Tampilan baru dan reset memakai tanggal naik. Toggle atas berupa satu kontrol dan berbagi state dengan header Tanggal.
- Ikuti AGENTS.md, bay-backend, bay-frontend, frontend-design, ponytail, dan DESIGN.md. Commit saat diminta.

## Review Focus

- UUID dan timestamp yang sama tidak boleh mengacak baris sumber pada tanggal sama. Uji Task 1.
- SQL dan pembanding saldo harus sama untuk multi-batch, overwrite, baris manual, dan sumber yang hilang. Uji Task 1.
- Filter dan pagination tidak menghitung ulang saldo dari subset yang terlihat. Uji Task 1.
- Penanda tanggal mundur memerlukan provenance asli dan tidak membocorkan kelompok berscope parsial. Uji Task 1–2.
- Toggle, header Tanggal, dan Saved View harus memakai state yang konsisten. Uji Task 2.

---

### Task 1: Urutan backend dan saldo yang konsisten

**Files:** ubah `server/src/features/explorer/explorer.repository.js`, `explorer.service.js`, dan default daftar transaksi pada `explorer.validation.js`. Tambah helper feature `transactionOrder.js` dan tes `server/tests/transactionOrder.test.js`. Perbarui `server/tests/explorerRunningBalance.test.js` sesuai perubahan batas database.

**Interfaces:**

- Helper mengekspor `transactionOrderAttributes()` untuk proyeksi Sequelize, `transactionOrder(sortBy, sortOrder)` untuk ORDER BY, dan `compareTransactionOrder(left, right)` untuk pembanding ascending saldo. Proyeksi internal memuat `source_row_number` dan `source_order_time`. Fallback nomor baris tidak tersedia selalu berada setelah baris teridentifikasi pada kelompok batch yang sama.
- Daftar transaksi tetap memakai `getTransactions(actor, filters)`. Tambahkan field `source_date_order_mismatch` (`boolean | null`) pada baris tabel, dengan null untuk scope parsial atau sumber yang tidak dapat diverifikasi. Tetap kirim running_balance dan status yang sudah ada.

- [x] Tulis regresi transaksi satu tanggal dengan ID `z` pada row_number 4 dan ID `a` pada row_number 5. Expect `z,a` untuk tanggal naik dan `a,z` untuk tanggal turun. Tambah kasus dua batch dan waktu commit sama, overwrite dari batch baru, transaksi manual, dan provenance tidak tersedia. Tulis tes query yang memastikan ORDER BY sumber diterapkan sebelum pagination, termasuk baris yang jatuh tepat di batas halaman.
- [x] Tambah contoh tanggal mundur. Saldo Awal `1000.00`, Excel row 4 tanggal 5 April kredit `100.00`, row 5 tanggal 3 April debit `200.00`. Expect urutan tanggal `3 April, 5 April`, saldo `1200.00, 1100.00`, dan penanda true pada baris terverifikasi dari sumber tersebut. Tambah filter yang hanya menyisakan 5 April dan expect saldo tetap `1100.00`. Uji penanda null pada share berscope detail serta sumber tanpa nomor baris.
- [x] Jalankan `node --test tests/transactionOrder.test.js tests/explorerRunningBalance.test.js` dari `server`. Expected — regresi urutan tabel gagal dengan ORDER BY ID saat ini.
- [x] Implementasikan proyeksi source_row_number melalui subquery MIN(row_number) dengan parameter transaksi dan batch asal serta keputusan insert asli. Ekspresi SQL memakai alias tabel yang benar dan konstanta SQL yang ditentukan aplikasi. Hindari join yang menggandakan transaksi atau count. Query histori saldo dan query halaman memakai proyeksi yang sama. Gunakan helper urutan SQL serta pembanding JS dengan perlakuan null, waktu, dan tipe nomor baris yang sama. Setelah pemakai baru terverifikasi, hapus query provenance terpisah hanya jika seluruh pemakainya sudah dialihkan.
- [x] Untuk sort tanggal, gunakan tanggal sebagai kunci utama dan seluruh pembeda provenance sesuai spec. Untuk sort lain, gunakan nilai kolom lalu urutan dasar ascending sebagai pembeda stabil. Gunakan query histori lengkap yang sudah berscope untuk memeriksa penurunan tanggal menurut baris sumber per batch. Attach penanda hanya pada baris yang terlihat, tanpa mengirim rincian kelompok tersembunyi.
- [x] Pertahankan serializer detail/pivot yang tidak memerlukan field baru. Verifikasi pemanggil `findTransactions` dari drilldown pivot tetap berfungsi. Ganti default daftar transaksi menjadi asc sambil mempertahankan default endpoint ekspor yang terpisah.
- [x] Jalankan regresi, suite server, lint dan syntax. Tambahkan tes opt-in MySQL pada database sementara mengikuti pengaman `_reset_test` yang sudah dipakai proyek, dengan fixture jumlah baris lebih dari satu halaman. Expected — hasil SQL sesuai pembanding saldo, count tidak berlipat, ID yang sama memiliki saldo yang sama lintas filter/sort/halaman. Bersihkan hanya database uji yang dibuat tes.

### Task 2: Toggle tanggal dan penanda konteks saldo

**Files:** ubah `client/src/features/home/ExplorerHome.jsx`, `client/src/features/explorer/components/ExplorerTable.jsx`, `ExplorerTable.css`, serta helper format atau state dalam feature jika logikanya dipakai ulang. Tambah `client/tests/transactionOrder.test.js` dan perbarui kontrak Saved View hanya jika dibutuhkan.

**Interfaces:** state sorting tetap `sortBy` dan `sortOrder` di ExplorerHome. ExplorerTable menerima handler `onToggleDateOrder`. Handler membalik arah jika sortBy tanggal, atau memilih tanggal naik jika sortBy kolom lain. Set page ke 1 dan hapus nama Saved View aktif sebagaimana handler sort saat ini. Penanda memakai field source_date_order_mismatch dari Task 1.

- [x] Tulis tes transisi tanggal asc menjadi desc dan kembali, sorting Kredit menjadi tanggal asc lewat toggle, serta konfigurasi Saved View lama yang tetap diterapkan. Tulis tes pemilihan pesan ketika sort bukan tanggal asc, ketika provenance menunjukkan tanggal mundur, serta ketika penanda null.
- [x] Jalankan `node --test tests/transactionOrder.test.js` dari `client`. Expected — state helper atau kontrak kontrol belum tersedia.
- [x] Ubah tampilan awal dan reset ke tanggal naik. Tambah satu toggle compact di heading tabel dengan label arah dan aria-label yang menjelaskan aksi berikutnya. Gunakan kelas CSS komponen terpisah dan pola ukuran tombol tabel. Header Tanggal dan toggle memperbarui state yang sama.
- [x] Jika sort selain tanggal asc aktif dan kolom Sisa Saldo ditampilkan, tampilkan informasi bahwa saldo mengikuti tanggal naik. Jika baris terverifikasi menunjukkan tanggal sumber mundur, tampilkan penanda urutan tanggal dinormalisasi dari Excel. Satukan pesan ketika keduanya berlaku agar tidak bertumpuk. Filter dan halaman tidak mengubah angka saldo. Penanda tidak menyatakan sumber terverifikasi ketika field null.
- [x] Jalankan tes client, lint dan build. Uji browser toggle/header, Saved View, sorting nominal, filter, pagination, dan penanda tanggal mundur pada desktop serta mobile. Uji pengurutan tanggal sama dengan data MySQL sebelum menyatakan susunan Excel sudah terjaga. Laporkan batas pengujian yang belum dijalankan.
- [x] Jalankan review akhir sesuai executing-plans, periksa git status/diff, dan siapkan ZIP perubahan, unified diff, patch yang lolos git apply --check, serta panduan integrasi dan fallback fungsi/JSX sesuai AGENTS.md. Dokumentasikan bahwa fitur ini tidak memerlukan penggantian tanggal sumber maupun kolom sequence baru.

## Hasil pelaksanaan

- Backend: 199 lulus, 2 opt-in dilewati pada suite biasa; lint dan syntax 150 file lulus.
- Client: 61 lulus; lint dan build dengan `--configLoader runner` lulus. Build masih memberi peringatan ukuran chunk.
- MySQL terpisah: 6 pengujian opt-in lulus, termasuk batas halaman, overwrite, multi-batch, transaksi manual, sumber hilang, dan share parsial. Database uji dibersihkan.
- Browser pada database uji: toggle/header, Saved View tanggal turun dan reset, sort nominal, filter, pagination, angka saldo tetap, serta penanda pada desktop/mobile diverifikasi.
- Review akhir independen: tidak ada Critical/Important. Field nullable pada scope parsial diperbaiki dengan regresi RED→GREEN; suite backend diulang.
- Tidak menambah dependency, migrasi, atau kolom sequence. Tanggal sumber dipertahankan. Belum commit.
- Batas: performa dengan volume produksi belum diukur; browser menggunakan data uji, bukan database aplikasi pengguna.
