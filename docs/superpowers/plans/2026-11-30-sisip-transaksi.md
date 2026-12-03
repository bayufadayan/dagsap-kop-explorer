# Sisip Transaksi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Kerjakan inline pada sesi yang sama setelah rencana disetujui.

**Goal:** Menyediakan tombol + di antara pengapit yang aman, default tanggal baris atas, posisi tersimpan dan saldo konsisten.

**Architecture:** Tambahkan posisi integer per laporan/origin/tanggal tanpa mengubah ledger_sequence asli. Backend menentukan celah dari histori lengkap dan memeriksanya lagi di bawah lock laporan saat commit. Form dan navigasi hasil simpan memakai jalur manual yang sudah ada.

**Tech Stack:** React 19, AG Grid Community 36, Bootstrap 5, Express 5, Sequelize 6, MySQL, node:test; tanpa dependency baru.

**Spec:** `docs/superpowers/specs/2026-11-30-sisip-transaksi-design.md`

## Global Constraints

- Filter boleh aktif jika kedua baris benar-benar bertetangga pada histori lengkap kelompoknya.
- Kedua pengapit harus berada di laporan dan Asal KOP yang sama.
- Fitur tersedia saat sorting tanggal naik.
- Tanggal baru boleh berbeda, berada dalam rentang inklusif tanggal pengapit, dan default mengikuti baris atas.
- Tidak ada dependency baru, perubahan batas tanggal laporan, edit Saldo Awal, sisipan lintas halaman, drag reorder, atau auto-commit/push.
- Pertahankan permission, fixed share filters, versi overwrite, transaksi atomik, audit, fingerprint, provenance Excel, keyboard dan mobile.
- Baca AGENTS.md, DESIGN.md, Ponytail, bay-backend, bay-frontend, frontend-design, TDD dan verification-before-completion saat eksekusi. Semua npm dijalankan dari client/ atau server/.

## Review Focus

- Share yang menyembunyikan pengapit/history tidak mendapat kemampuan sisip atau metadata tersembunyi (Task 2/3).
- Trash yang kembali aktif, edit tanggal/origin, dan rollback import tidak merusak urutan posisi (Task 1/5).
- Dua penyisip atau import/manual paralel tidak menghasilkan urutan nondeterministik atau data parsial (Task 3/5).
- Filter/sort/page berubah ketika form atau request terbuka tidak memindahkan hasil ke celah lama tanpa konfirmasi (Task 4/5).
- Saldo Awal bulan sebelumnya dan input tanggal batas tidak mendorong perubahan batas tanggal laporan (Task 2/4/5).

## Peta file

- Migration baru `server/src/database/migrations/20261130160000-add-ledger-position.cjs`: posisi/backfill/recovery.
- `server/src/database/models/transactions.model.js`: field posisi.
- `server/src/features/explorer/transactionOrder.js`, `explorer.repository.js`: satu kontrak urutan dan SQL lookup posisi.
- Baru `server/src/features/explorer/transactionPosition.service.js`: alokasi append/shift di bawah lock laporan, khusus orchestration database.
- Baru `server/src/features/explorer/transactionInsertion.service.js`: kelayakan pengapit dan validasi konteks.
- `transactionCreate.validation.js`, `transactionCreate.service.js`, `explorer.service.js`, `explorer.routes.js`: context opsional, metadata list, validate dan commit.
- `server/src/features/imports/imports.commit.js`, `imports.rollback.js`, `explorer/transactionEdit.service.js`, `transactionTrash.service.js`: integrasi posisi dengan lifecycle yang ada.
- `client/src/features/explorer/api/explorerApi.js`, `components/ExplorerTable.jsx`, `ExplorerTransactionGrid.jsx`, `ExplorerManualEntry.jsx`, `ExplorerTable.css`, `ExplorerManualEntry.css`, `client/src/features/home/ExplorerHome.jsx`: metadata celah, tombol, form kontekstual, hasil simpan.
- Baru `client/src/features/explorer/components/ExplorerInsertButton.jsx` dan CSS miliknya jika styling khusus diperlukan: satu komponen tombol, tanpa row sintetis.
- Tes baru server/client dan harness browser test-only; tidak menambah helper ke production hanya untuk memudahkan test.

## Task 1: Posisi urutan yang mendukung sisipan

**Files:** migration/model, transactionOrder/repository, transactionPosition.service, import commit/rollback, manual create, edit/trash sesuai peta.

**Interfaces:** `allocateAppendPosition({ report_id, asal_kop, transaction_date }, transaction) -> string`; `reserveInsertionPositions({ report_id, asal_kop, transaction_date, start_position, count }, transaction) -> string[]`. start_position adalah posisi pertama yang akan dipakai baris baru; geser seluruh posisi >= start_position dalam kelompok sebesar count, termasuk Trash, lalu kembalikan posisi berurutan mulai start_position. Pemanggil sudah memegang lock laporan; gunakan BigInt/string, semua query memakai transaction yang sama. Tidak mencampur posisi antar-normalized origin/tanggal.

- [ ] Tulis `server/tests/transactionPosition.test.js`: urutan tanggal sama memakai posisi lalu sequence; DESC persis kebalikannya; angka melampaui Number.MAX_SAFE_INTEGER tetap benar; posisi input banyak baris mengikuti input; SQL list dan lookup memakai tiga kunci yang sama.
- [ ] Jalankan `node --test tests/transactionPosition.test.js tests/transactionOrder.test.js` dari server/. Expected: FAIL untuk posisi baru sebelum implementasi; catat kegagalan yang sesuai.
- [ ] Tambahkan migration/model serta allocator/shift; backfill mempertahankan seluruh urutan lama dan tidak menulis business fields. Migration pulih setelah addColumn/backfill/index dan menjadi no-op setelah selesai. Overflow menggagalkan transaksi.
- [ ] Perbarui kedua jalur create nyata, comparator saldo, SQL list/position dan pemindahan tanggal/origin. Same-group overwrite tetap mempertahankan posisi. Shift mencakup Trash. Audit sisipan mencatat konteks; metadata shift tidak dianggap edit isi. Kompensasi overwrite pada rollback import mempertahankan posisi terkini bila tanggal/origin tidak berubah, atau allocateAppendPosition pada kelompok tujuan bila berubah; jangan menyalin posisi snapshot mentah. Rollback insert tetap soft-delete tanpa memadatkan posisi.
- [ ] Tambahkan `server/tests/transactionPosition.mysql.test.js` dengan database acak terpisah: migrasi data lama, interrupted migration, append manual/import, shift dan restore, rollback audit, pindah tanggal/origin, cleanup hanya DB yang dibuat test.
- [ ] Jalankan unit di atas dan `$env:RUN_INSERT_MYSQL_TESTS='1'; node --test tests/transactionPosition.mysql.test.js`. Expected: semua PASS tanpa mengakses database kerja.

## Task 2: Kelayakan celah dari histori lengkap

**Files:** transactionInsertion.service, explorer.service/repository/routes, schema query yang ada; tes `server/tests/transactionInsertion.test.js`.

**Interfaces:** `getInsertionGaps(actor, filters, pageRows, transaction) -> InsertGap[]`; `InsertGap = { above_id, below_id, above_version, below_version, default_date, min_date, max_date }`. Response list `meta.insert_gaps`; kosong untuk aktor tanpa izin, sorting lain, data ambigu, atau tidak ada pasangan layak. Jangan mengubah pagination count.

- [ ] Tulis tes untuk A/B bertetangga, A/X/B dengan X tersembunyi oleh q/kolom/tanggal, origin/laporan berbeda, label origin legacy ekuivalen, scope report/origin, fixed share parsial, halaman terakhir/pertama, sorting DESC/nominal, dan Saldo Awal bulan sebelumnya.
- [ ] Jalankan `node --test tests/transactionInsertion.test.js`. Expected: FAIL karena metadata/aturan belum tersedia.
- [ ] Implementasikan hanya pasangan adjacent yang terlihat pada halaman saat ini. Cari successor di histori aktif kelompok lengkap sebelum filter pengguna; cek visibility kedua pengapit dengan WHERE tabel yang sama, dalam snapshot list. Untuk scope fixed parsial, fail closed tanpa mengirim hidden ID/jumlah. Tanggal default wajib valid dalam laporan dan irisan batas pengapit; Saldo Awal ganda tidak eligible.
- [ ] Tambahkan `insert_gaps` secara additive ke route dan API client; endpoint tetap authenticate, explorer.view dan share-read audit. Metadata hanya diberikan dengan transactions.create.
- [ ] Jalankan tes di atas dan `node --test tests/explorerRunningBalance.test.js tests/transactionOrder.test.js`. Expected: PASS; saldo/pagination lama tidak berubah.

## Task 3: Validate dan commit sisipan atomik

**Files:** transactionCreate.validation/service, transactionInsertion.service; tes `server/tests/transactionInsertCommit.test.js` serta MySQL Task 1.

**Interfaces:** context opsional `insertion: { above_id: UUID, below_id: UUID, above_version: positive integer, below_version: positive integer, view: transactionsQuerySchema }` pada validate dan commit manual. Mode biasa tanpa context tetap kompatibel. `assertInsertionContext(actor, insertion, rows, transaction, { lock }) -> { report, origin, above, below }`. Context invalid mengembalikan error umum tanpa detail pengapit di luar scope.

- [ ] Tes RED: context palsu, permission kurang, anchor beda laporan/origin, stale version, anchor dihapus, gap disisipi/restore, tanggal di luar pengapit/bulan, input tanggal menurun, overwrite dalam mode sisip, fixed share berubah, serta mixed insert/insert_as_new/skip.
- [ ] Jalankan `node --test tests/transactionInsertCommit.test.js tests/manualMasterSelection.test.js`. Expected: tes baru FAIL, tes lama tetap menggambarkan perilaku biasa.
- [ ] Integrasikan context ke dua fase review manual. Commit wajib lock report lalu locking reads keadaan terbaru dan periksa ulang adjacency/versions/visibility/date sebelum mutasi masters/transaksi. Jika stale, 409 `INSERTION_POSITION_CHANGED` dengan pesan pada spec. Jangan menciptakan report baru di jalur ini.
- [ ] Simpan hanya posisi untuk baris yang benar-benar diinsert. Beberapa tanggal diproses dalam urutan input tidak menurun; reserve sekali per tanggal. All-skip tidak menggeser posisi. Pertahankan ID response, audit atomik, versi dan duplikasi sesuai policy manual. Tambahkan context audit tanpa mengubah enum action.
- [ ] Tes MySQL melalui service nyata: dua commit celah sama (satu sukses/satu konflik); celah berbeda (hasil serial valid); createTransactions versus commitOfficialImport pada report yang sudah ada; audit failure mengembalikan seluruh shift/masters/insert. Gunakan fixture sintetis master/session/report dan barrier Promise, bukan delay acak atau hanya db.transactions.create.
- [ ] Jalankan unit di atas dan `$env:RUN_INSERT_MYSQL_TESTS='1'; node --test tests/transactionPosition.mysql.test.js`. Expected: PASS, saldo/list/lookup sesuai urutan input setelah kedua transaksi selesai.

## Task 4: Tombol + dan form kontekstual

**Files:** file client sesuai peta; tes `client/tests/transactionInsertion.test.js` dan harness browser Task 5.

**Interfaces:** `ExplorerTable` menerima `insertGaps`, `onInsert(gap)`. Grid memetakan above_id ke tombol pada batas bawah sel aksi baris tersebut. `ExplorerManualEntry` menerima `insertionContext` opsional dan `defaultDate`; `requestPayload` menyertakan context hanya untuk mode sisip. Home menjadi pemilik konteks form agar kedua entry point biasa tetap bekerja.

- [ ] Tes RED untuk payload context tetap identik saat validate/commit; default tanggal dari above, origin/report terkunci, min/max date dari server, banyak baris default yang sama, mode sisip tidak menawarkan overwrite. Gunakan helper nyata bila logika perlu dipisah; jangan hanya regex yang menyalin implementasi.
- [ ] Jalankan `node --test tests/transactionInsertion.test.js` dari client/. Expected: FAIL sebelum perubahan.
- [ ] Implementasikan tombol kecil yang tidak mengubah jumlah baris/pagination atau menimpa tombol detail. Jangan bergantung pada hover; label aksesibel pada spec, focus-visible, sentuhan mobile dan layout pinned yang tidak terpotong. DOM renderer tombol menjadi file komponen sendiri sesuai bay-frontend.
- [ ] Buka form dengan konteks server. Saat filter/sort/page berubah selama form terbuka, batalkan konteks posisi dan tampilkan pesan; jangan mengirim konteks lama atau menyimpan sebagai tambah biasa diam-diam. 409 mempertahankan input dan meminta pilih ulang posisi, tanpa retry commit otomatis.
- [ ] Reuse hasil simpan/navigasi ID baru pertama dan sage highlight. Jika hasil disembunyikan filter, gunakan pilihan detail/tampilkan yang sudah ada. Pastikan error navigation tidak mencapai catch save. Hapus stale context saat modal ditutup atau mode tambah biasa dibuka.
- [ ] Jalankan unit baru dan `npm test` dari client/. Expected: PASS; kedua entry point tambah biasa tetap kompatibel.

## Task 5: Integrasi, browser, dan review akhir

**Files:** test MySQL, fixture browser test-only dan perbaikan terbatas yang dibuktikan test RED.

**Interfaces:** harness membuat DB acak dengan prefix uji, migrate/seed data sintetis dan akun uji, menjalankan backend di port terpisah serta client test dengan proxy ke backend itu. Jangan membaca/mengubah kredensial atau sesi pengguna. Simpan URL test dan cara cleanup proses/DB pada log verifikasi.

- [ ] Tambahkan/selesaikan assertion integrasi: saldo lengkap setelah sisipan 09 Apr di antara dua tanggal sama, tanggal 10 Apr di antara 09/11 Apr, input banyak baris, dua KOP pada report sama, origin legacy, Trash yang dipulihkan, overwrite pindah kelompok, rollback import, filter kolom, sort NULL/tie, dan posisi lookup di halaman lain.
- [ ] Jalankan `npm test`, `npm run lint`, `npm run check` dari server/. Jalankan `npm test`, `npm run lint`, `npm run build` dari client/. Expected: exit 0; laporkan warning dan skipped test secara eksplisit. Jalankan MySQL opt-in di atas secara terpisah.
- [ ] Buka URL harness melalui browser yang tersedia; verifikasi desktop 1366x768 dan mobile 390x844. Uji plus dengan filter aman, hilang jika ada hidden middle row, beda KOP/report, DATE ASC versus DESC/nominal, input default tanggal atas, edit tanggal ke batas bawah/atas, Tab/Enter, reduced motion, konflik dua tab, hasil filter-hidden, dan kegagalan lookup sesudah commit (record tetap satu).
- [ ] Jika alat browser tidak mendukung viewport/reduced motion atau gagal terhubung, catat pemeriksaan yang benar-benar terhalang dan lakukan pemeriksaan lain. Tidak berhenti hanya karena browser utama tidak login: harness menyediakan akun dan database uji sendiri.
- [ ] Review independen seluruh diff terhadap spec; perbaiki temuan penting dengan RED→GREEN dan jalankan suite terkait lagi. Review terutama semantics asal legacy, audit/rollback dan lock order.
- [ ] Periksa `git diff --check`, `git diff`, `git status --short`. Laporkan implementasi, hasil test aktual, keputusan/biaya dan batas pengujian terpisah. Jangan commit sebelum permintaan eksplisit pengguna untuk perubahan ini.

## Pemeriksaan rencana

- Task 1 memasok urutan yang dipakai Task 2/3; Task 2 memasok InsertGap yang dipakai Task 4; Task 3 menerima payload context dari Task 4. Task 5 memeriksa seluruh kontrak melalui service dan browser nyata.
- Rencana tidak mengklaim mengatasi race pembuatan laporan baru dari pekerjaan sebelumnya; jalur sisipan mewajibkan report existing. Temuan tersebut tetap perlu dicatat, bukan dianggap teruji oleh concurrency sisipan.
- Dokumen ini belum merupakan hasil implementasi atau hasil test.
