# Reset Transaksi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Administrator dapat menghapus permanen transaksi dan data import dalam tiga cakupan, dengan master, akun, dan catatan pelaksanaan tetap tersedia.

**Architecture:** Tambahkan endpoint preview, eksekusi, dan audit reset di feature Explorer menggunakan service khusus. Gunakan katalog permission, normalisasi Asal KOP, Sequelize transaction, dan tabel audit yang sudah ada. Panel reset menggunakan modal dan pola React Query yang dipakai Explorer.

**Tech Stack:** Express, Sequelize, MySQL/InnoDB, Zod, React, Bootstrap, TanStack Query, dan node:test.

**Spec:** [Reset data transaksi](../specs/2026-11-30-reset-transaksi-design.md).

## Global Constraints

- Permission `transactions.reset.period`, `transactions.reset.origin`, dan `transactions.reset.all` berdiri sendiri. Hanya akun login dengan permission yang sesuai yang dapat menjalankannya.
- Reset semua mensyaratkan `originScope === null`. Reset lain mengikuti scope akun dan normalisasi Asal KOP yang berlaku.
- Periode berarti tahun/bulan laporan. Bersihkan transaksi aktif dan Trash, revisi, batch, baris import, dan draft dengan identitas cakupan yang dapat dibuktikan.
- Pertahankan master, riwayat master, akun, permission, sesi, share link, Saved View, dan identitas laporan. Lepas referensi import pada riwayat master dalam transaction penghapusan.
- Pertahankan pemeriksaan foreign key. Gunakan konfirmasi `RESET`. Catatan pelaksanaan memuat ringkasan, pelaksana, waktu, dan hasil.
- Ikuti AGENTS.md, bay-backend, bay-frontend, frontend-design, ponytail, dan DESIGN.md. Tambahkan dependency hanya jika kebutuhan nyata tidak dapat dipenuhi paket terpasang.
- Jalankan pengujian penghapusan hanya pada database uji yang dibuat khusus. Commit perubahan fitur saat Bayu meminta.

## Review Focus

- Draft tanpa laporan dan saldo awal bulan sebelumnya dipilih berdasarkan identitas cakupan. Uji Task 1 dan 4.
- Referensi lintas batch dan foreign key kompensasi tidak menyebabkan penghapusan melebar. Uji Task 2 dan 4.
- Import atau transaksi baru di antara preview dan eksekusi memerlukan preview ulang. Uji Task 2 dan 4.
- Permintaan berulang, kegagalan audit, dan kegagalan di tengah penghapusan memberikan hasil konsisten. Uji Task 2 dan 4.
- Administrator berscope terbatas, share link, dan audit lintas scope tidak mengungkap atau menghapus data lain. Uji Task 1–3.

---

### Task 1: Permission dan preview cakupan reset

**Files:** tambah `server/src/features/explorer/transactionReset.validation.js`, `transactionReset.service.js`, `transactionReset.repository.js`, dan `transactionReset.routes.js`. Ubah `server/src/shared/permissions.js` dan `server/src/app.js`. Tambah `server/tests/transactionReset.test.js`, ubah `server/tests/permissions.test.js`.

**Interfaces:**

- `ResetScope` berupa `{ mode: 'all' }`, `{ mode: 'origin', asal_kop: string }`, atau `{ mode: 'period', asal_kop: string, year: number, month: number }`. Validasi strict dengan Zod, tahun mengikuti batas laporan di proyek, bulan 1–12.
- `previewTransactionReset(actor, scope)` menghasilkan `{ preview_id, scope, counts, conflicts, expires_at }`. `counts` berisi `active_transactions`, `trashed_transactions`, `transaction_revisions`, `import_batches`, `import_rows`, dan `draft_batches`. `conflicts` berupa daftar pesan yang dapat ditindaklanjuti.
- `POST /api/v1/transactions/reset/preview` menerima ResetScope. Mount router sebelum router Explorer yang memiliki guard umum `explorer.view` dan route dinamis `/transactions/:id`, sehingga permission reset berdiri sendiri.

- [ ] Tulis tes katalog tiga permission dengan `can_assign_to_share: false`, penolakan share link, permission mode berbeda, reset semua pada akun terbatas, scope Asal KOP salah, serta input mode yang memiliki field berlebih. Panggil service dan router nyata dengan mock hanya pada batas database atau autentikasi.
- [ ] Tulis fixture April berisi saldo awal 28 Maret, transaksi aktif dan Trash, serta draft April, draft tanpa report, dan batch Mei pada Asal KOP yang sama. Assert reset periode April memilih saldo awal Maret serta draft April, reset origin memilih draft tanpa report, dan reset semua mencakup draft tanpa origin. Asal KOP lain tetap di luar target. Uji variasi kapitalisasi dan spasi.
- [ ] Jalankan `node --test tests/transactionReset.test.js tests/permissions.test.js` dari `server`. Expected — tes kontrak baru gagal sebelum implementasi.
- [ ] Implementasikan `assertResetScope(actor, scope)` di service, serta `collectResetTargets(scope, transaction)` di repository. Target berisi transaksi, revisi, batch, dan import rows yang benar-benar dipilih, termasuk pemeriksaan referensi eksternal. Batch dengan status `processing` dalam cakupan menghasilkan konflik yang menjelaskan proses masih berjalan. Referensi transaksi dari luar cakupan menghasilkan konflik sebelum penghapusan, tanpa memperluas target.
- [ ] Preview menyimpan record di `access_audit_logs` dengan `event_type: 'transactions.reset.preview'`. `id` menjadi `preview_id`. `after_data` berisi scope, counts, digest target, state `preview`, dan batas berlaku 10 menit. Digest SHA-256 menghitung manifest deterministik dari ID dan versi/nilai relevan seluruh target, termasuk batch dan import rows. Gunakan node:crypto. Target besar diproses berurutan dan tidak dikirim ke client. Bind preview ke user dan sesi pelaksana.
- [ ] Jalankan kembali tes Task 1. Expected — seluruh tes lulus. Mekanisme `npm run db:seed` yang sudah ada mendaftarkan permission baru, tanpa otomatis memberi hak reset kepada akun lain.

### Task 2: Eksekusi atomik dan catatan hasil reset

**Files:** lanjutkan service, repository, router, validasi, dan tes Task 1. Tambah `server/tests/transactionResetAudit.test.js`.

**Interfaces:**

- `executeTransactionReset(actor, { preview_id, confirmation }, requestId)` menghasilkan `{ audit_id, state: 'succeeded', scope, deleted_counts }`. `confirmation` wajib persis `RESET`.
- `POST /api/v1/transactions/reset/execute` memanggil fungsi tersebut setelah autentikasi, CSRF, dan pemeriksaan permission.
- `GET /api/v1/transactions/reset/audit?page=1&limit=20` memanggil `getTransactionResetAudit(actor, query)`. Wajib login, `audit.view`, dan salah satu permission reset. Kembalikan record hanya jika seluruh cakupannya berada dalam akses akun saat ini.

- [ ] Tambah tes preview milik akun lain, sesi lain, kedaluwarsa, konflik, izin dicabut, serta digest berubah walaupun jumlah baris tetap sama. Expected — HTTP 409 untuk preview berubah dan tidak ada penghapusan. Tambah tes replay preview yang sudah sukses mengembalikan hasil yang sama, dan preview `started` mengembalikan konflik proses berjalan.
- [ ] Tambah tes kegagalan setelah pembersihan revisi atau import rows. Assert rollback mengembalikan semua data, hasil audit `failed` tersimpan di luar transaction yang dibatalkan, dan master serta akun tetap identik. Tambah tes audit awal gagal, audit sukses gagal, proses berhenti pada state `started`, dan hasil query audit berscope terbatas.
- [ ] Jalankan tes Task 1 dan 2. Expected — tes eksekusi baru gagal sebelum implementasi.
- [ ] Validasi ulang preview dan permission saat eksekusi. Klaim record audit secara atomik dari `preview` menjadi `started` dengan `started_at` dan request ID sebelum transaction penghapusan. Permintaan kedua tidak dapat mengklaim preview yang sama. Penolakan validasi tidak menghapus data.
- [ ] Di transaction `REPEATABLE READ`, ambil lock rentang primary key pada `import_batches` dan `reports` secara berurutan untuk menahan penyisipan batch/report baru selama reset. Ini sengaja menahan penulisan import/laporan selama aksi administratif singkat. Kumpulkan ulang target dengan locking reads, bandingkan digest dan periksa lagi konflik. Pertahankan urutan internal batch, baris import, laporan, dan transaksi yang dipakai alur terkait. Deadlock atau lock timeout menghasilkan rollback dan konflik yang dapat dicoba ulang, tanpa retry penghapusan diam-diam.
- [ ] Lepas `master_revisions.import_batch_id` dan `import_row_id` hanya untuk target yang dihapus. Lepas referensi kompensasi antar revisi target, lalu hapus revisi target, import rows target, transaksi target, dan batch target dalam urutan yang memenuhi FK. Referensi eksternal yang ditemukan saat lock menghasilkan konflik. Tidak memakai TRUNCATE atau mematikan foreign key. Record master, revisi master, dan laporan tetap tersedia.
- [ ] Ubah audit menjadi `transactions.reset.succeeded`, berisi scope, jumlah nyata yang dihapus dan `finished_at`, dalam transaction yang sama. Jika rollback, ubah record `started` menjadi `transactions.reset.failed` setelah rollback dengan kode error yang aman. Jika server berhenti atau audit akhir gagal ditulis, state `started` tetap menunjukkan hasil belum diketahui. Jangan menyimpan pesan SQL atau payload transaksi pada audit.
- [ ] Jalankan tes Task 1–2, lalu `npm test`, `npm run lint`, dan `npm run check` dari `server`. Expected — tes serta pemeriksaan lulus.

### Task 3: Panel reset, pengaturan akses, dan daftar catatan

**Files:** tambah `client/src/features/explorer/api/resetApi.js`, `client/src/features/explorer/helper/resetState.js`, `client/src/features/explorer/components/ExplorerResetPanel.jsx`, `ExplorerResetPanel.css`, dan `ExplorerResetAudit.jsx`. Ubah `client/src/features/home/ExplorerHome.jsx` dan `client/src/features/access/AccessPage.jsx`. Tambah `client/tests/transactionReset.test.js`.

**Interfaces:** API client mengekspor `previewTransactionReset(scope)`, `executeTransactionReset(input)`, dan `getTransactionResetAudit(query)` menggunakan kontrak Task 1–2. `ExplorerResetPanel({ onClose, onReset })` memakai akun pada auth store. `ExplorerResetAudit()` memuat catatan hanya ketika permission audit dan reset terpenuhi. `resetState.js` mengekspor `getResetModes(actor)` serta `canExecuteReset({ preview, scope, confirmation, pending })` untuk logika UI yang diuji.

- [ ] Tulis tes mode yang tersedia untuk setiap permission secara terpisah, mode all pada originScope terbatas, konfirmasi salah, preview konflik atau kedaluwarsa, scope berubah, dan submit berjalan. Contoh assert — `getResetModes({ accessType: 'share', permissions: ['transactions.reset.all'], originScope: null })` menghasilkan `[]`. `canExecuteReset` false jika scope berbeda dari preview walaupun teks konfirmasi `RESET`.
- [ ] Jalankan `node --test tests/transactionReset.test.js` dari `client`. Expected — kontrak UI baru belum tersedia.
- [ ] Tambahkan label ketiga permission di halaman Kelola Akun dan Akses. Tambah aksi Reset Data Transaksi pada panel Data dan ruang kerja untuk akun yang memiliki permission reset, termasuk ketika Explorer kosong atau akun tidak memiliki `explorer.view`. Gunakan pilihan Asal KOP berscope dari sumber yang mengizinkan permission reset. Jika perlu endpoint opsi khusus di reset router, gunakan `GET /api/v1/transactions/reset/options`, kembalikan Asal KOP dan tahun/bulan yang relevan tanpa nominal transaksi, dan sertakan tes permission-nya pada Task 1.
- [ ] Implementasikan modal compact dengan pilihan cakupan, preview counts, konflik dan petunjuk draft tanpa periode, input konfirmasi, serta hasil dengan ID audit. Perubahan scope mengosongkan preview dan konfirmasi. Respons preview lama tidak boleh menimpa pilihan terbaru. Tombol eksekusi nonaktif selama permintaan. HTTP 409 memerlukan preview baru. Kesalahan koneksi setelah eksekusi tidak menyatakan gagal terverifikasi, dan meminta pemeriksaan catatan berdasarkan preview ID.
- [ ] Tampilkan catatan reset dengan pelaksana, waktu, scope, counts, dan hasil. State `started` ditulis sebagai hasil belum diketahui. Setelah sukses, tutup detail/review lama dan invalidate transaksi, detail/revisi, Trash, laporan, opsi, ringkasan, chart, pivot, batch rollback, preview import, dan audit reset yang sudah aktif. Jangan mengambil ulang draft yang telah dihapus.
- [ ] Jalankan tes Task 3, `npm test`, `npm run lint`, dan `npm run build` dari `client`. Expected — lulus. Jika sandbox memblokir esbuild config loader, jalankan opsi Vite yang sudah terbukti `npm run build -- --configLoader runner` dan laporkan perbedaannya.

### Task 4: Verifikasi integrasi dan penyerahan

**Files:** tambah `server/tests/transactionReset.mysql.test.js` untuk tes opt-in dengan database uji yang jelas. Fixture dan cleanup hanya menyentuh database tersebut. Tambah panduan integrasi atau penyerahan sesuai AGENTS.md bila implementasi memerlukan artefak distribusi.

- [ ] Tulis tes integrasi yang menjalankan service reset dan relasi FK sungguhan. Gunakan database khusus bersufiks `_reset_test`, tolak konfigurasi database aplikasi, dan jalankan hanya dengan environment opt-in eksplisit. Sebelum implementasi Task 2 selesai, konfirmasikan skenario penghapusan parsial belum memenuhi expected state.
- [ ] Dalam MySQL uji, jalankan tiga cakupan, saldo awal bulan sebelumnya, Trash, draft tanpa report, FK kompensasi, riwayat master, konflik lintas batch, rollback error, dan import ulang file yang sama. Assert master, riwayat master, akun, akses, dan identitas laporan tetap tersedia. Expected — target hilang, data di luar target identik, foreign key tetap aktif.
- [ ] Uji dua koneksi database dengan import commit, prepare draft, edit, manual create pada laporan baru, reset lain, serta retry request yang sama. Expected — perubahan terlihat sebagai konflik preview atau berurutan di luar transaction reset, tanpa penghapusan parsial atau hasil audit palsu. Verifikasi range locks ketika tabel kosong. Jika strategi lock gagal pada versi MySQL yang didukung, perbaiki strategi dan ulangi tes sebelum menyatakan konkurensi aman.
- [ ] Jalankan browser terhadap database uji untuk memilih tiga mode, preview, mengubah scope, mengetik konfirmasi, submit, audit, dan memperbarui Explorer. Uji pula akun tanpa permission, akun terbatas dan share link, serta viewport mobile. Interaksi penghapusan hanya pada fixture database uji. Jika database uji tidak tersedia, laporkan pengujian MySQL dan browser terintegrasi sebagai belum dijalankan.
- [ ] Jalankan suite, lint server/client, syntax server, dan build client yang relevan setelah perubahan terakhir. Tinjau akhir dengan reviewer baru sesuai executing-plans atau requesting-code-review, perbaiki temuan penting dengan regression test, dan laporkan hasil serta batas pengujiannya.
- [ ] Periksa git status dan diff. Siapkan ZIP berisi file yang berubah, unified diff, patch yang diverifikasi `git apply --check` pada sumber aktual, serta panduan integrasi dengan fallback fungsi/JSX lengkap. Laporkan bahwa permission perlu disinkronkan lewat `npm run db:seed` dari `server`, lalu diberikan melalui Kelola Akun dan Akses.
