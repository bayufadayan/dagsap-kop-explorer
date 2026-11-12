# KOP Explorer — Database Design & ERD v1.1

**Status:** Baseline teknis v1.1 — skema 17 tabel tersinkron dengan API Contract; perlu uji migration dan Excel dummy sebelum production  
**Tanggal:** 14 Oktober 2026  
**Teknologi:** MySQL 8+, Sequelize, Node.js/Express  
**Cakupan:** 17 tabel, data transaksi dan master, impor Excel, riwayat, akses, Saved Views, dan Safe Rollback.

## 0. Keputusan yang sudah dikunci

1. Satu `reports` = satu bulan/tahun KOP Pusat. Berbagai upload (terpisah atau kumulatif) dapat berkontribusi ke laporan yang sama.
2. `period` mengikuti nilai yang benar-benar ada di Excel; jangan menyimpulkannya dari tanggal.
3. `transactions` menyimpan **kondisi terkini**; versi sebelumnya ada di `transaction_revisions`; jejak setiap upload ada di `import_batches` dan `import_rows`.
4. SHA-256 untuk *content fingerprints*, **bukan** primary key dan **bukan** constraint `UNIQUE`. `reference_no` juga tidak `UNIQUE`.
5. `reported_balance` adalah nilai yang dicatat Excel. Saldo hitung (jika urutan dan kelengkapan memenuhi syarat) diperoleh melalui kalkulasi, bukan menimpa saldo asli.
6. Rekap bawah Excel dipakai untuk validasi **file itu sendiri**, tidak disimpan sebagai transaksi. Jika rekap kumulatif tidak sebanding dengan cakupan baris, statusnya *unverifiable*, bukan otomatis *mismatch*.
7. Import resmi dan edit web keduanya diperbolehkan. Kandidat konflik memerlukan review, tidak ada overwrite diam-diam.
8. Safe Rollback melalui *compensating changes*, bukan hard delete. Master data yang berubah dalam import juga tunduk pada pemeriksaan rollback.
9. Admin login menggunakan permission; penerima share token menggunakan permission yang diberikan link. Link berlabel penerima, tercatat pembuat dan jalur aksesnya. Label bukan bukti identitas manusia.
10. Share dapat menyimpan konfigurasi `saved_views` dan batas akses laporan; mode Live View (data transaksi selalu terbaru).
11. Share read-only boleh tanpa tanggal kedaluwarsa dengan revoke/rotasi; share yang mengizinkan mutasi wajib memiliki expiry.
12. Temporary Excel Explorer memproses data **di memory browser**, tanpa catatan import/database; tidak mencocokkan master DB, tetapi tetap parsing, mapping, dan validasi format minimal.
13. Export KOP menyertakan ID transaksi dan versi, agar hasil export dapat diimpor kembali dan dicocokkan lebih pasti; file Excel legacy tetap didukung tanpa ID.
14. Data tidak di-*hard delete* melalui fitur aplikasi. Transaksi masuk menu Tempat Sampah, dapat dipulihkan dan dicatat dalam audit.

**Kebijakan operasional v1.1 (default desain, konfirmasi pemilik data sebelum production):**
- Validasi rekap `mismatch` **memblokir commit** secara default. Override hanya bila permission `imports.validation.override` tersedia **dan alasan wajib**, semuanya dicatat pada `import_batches.review_config`. Untuk `unverifiable` / `not_available`, beri warning dan tetap boleh lanjut bila validasi lain lulus.
- Draft `processing/review/failed/cancelled` yang tidak pernah committed disimpan maksimal **7 hari** secara default (`IMPORT_DRAFT_RETENTION_DAYS`); background cleanup menghapus nilai mentah sensitif dari draft (mengganti `raw_data` dengan marker redaksi JSON), tetap mempertahankan batch metadata ringkas. Sesi review draft habis → perlu upload ulang. Batch `committed` / audit revisi mengikuti kebijakan retensi perusahaan, tidak dibersihkan oleh mekanisme ini.
- Larangan hard delete berlaku untuk **transaksi/master/riwayat bisnis melalui UI**. Pembersihan staging data sensitif yang belum committed adalah proses retensi yang berbeda; log cleanup perlu disimpan.

## 1. Konvensi tipe, identitas, dan transaksi

- **Primary key dan foreign key:** `CHAR(36)` berisi UUID, untuk kemudahan debugging Sequelize. Dapat dioptimalkan ke `BINARY(16)` di masa mendatang, *jangan dicampur* tanpa migrasi.
- **Timestamp:** `DATETIME(3)` dalam UTC; tampilkan sesuai zona pengguna (default Asia/Jakarta). `transaction_date` tetap `DATE` sebagai tanggal bisnis, jangan konversi timezone.
- **Uang:** `DECIMAL(18,2)`, jangan `FLOAT`/`DOUBLE`. Nilai kosong debit/kredit dinormalisasi ke `0.00` setelah parsing, tetapi disimpan mentah di `raw_data`.
- **Hash:** SHA-256 heksadesimal `CHAR(64)` dari canonical JSON dengan urutan field dan aturan normalisasi yang berversi.
- **Nama/tulisan:** UTF8MB4, master memakai kolom kunci normalisasi yang dibentuk konsisten oleh backend. Nilai sumber Excel dipertahankan dalam `import_rows.raw_data`.
- **FK audit:** `ON DELETE RESTRICT` atau `SET NULL` hanya untuk relasi opsional yang benar-benar aman; hindari `CASCADE DELETE` pada seluruh tabel audit dan transaksi.
- **Perubahan penting:** update transaksi, revision insert, perubahan master, import row decision, dan status batch dikomit atomik dalam **satu MySQL transaction**. Mutasi share link / permission user beserta `access_audit_logs` juga dikomit atomik per aksi. Gunakan optimistic locking (`version`) dan validasi permission di backend.
- **Hak akses:** setiap request database mengecek permission serta `share_links.scope_type`/`scope_report_id`; frontend hanya mengatur pengalaman UI, bukan otorisasi.

## 2. ERD relasi utama

```mermaid
erDiagram
  reports ||--o{ transactions : contains
  reports ||--o{ import_batches : groups
  departments ||--o{ transactions : classified_as
  departments ||--o{ pic_mappings : maps
  accounts ||--o{ transactions : classified_as
  import_batches ||--o{ import_rows : contains
  import_batches ||--o{ transactions : first_import
  import_rows o|--o{ transaction_revisions : triggers
  transactions ||--o{ transaction_revisions : versions
  transactions o|--o{ import_rows : recognized_as
  import_batches o|--o{ master_revisions : triggers
  import_rows o|--o{ master_revisions : triggers
  users ||--o{ user_permissions : has
  permissions ||--o{ user_permissions : granted
  users ||--o{ saved_views : owns
  users ||--o{ share_links : creates
  saved_views o|--o{ share_links : presented_by
  share_links ||--o{ share_link_permissions : grants
  permissions ||--o{ share_link_permissions : assigned
  users o|--o{ access_sessions : logged_in_as
  share_links o|--o{ access_sessions : redeemed_as
  access_sessions o|--o{ import_batches : initiated
  access_sessions o|--o{ transaction_revisions : changed
  access_sessions o|--o{ master_revisions : changed
  users ||--o{ access_audit_logs : changes_access
  access_sessions o|--o{ access_audit_logs : initiated_change
  share_links o|--o{ access_audit_logs : audited_share
```

**Catatan:** `master_revisions.entity_type + entity_id` adalah referensi polimorfik ke `accounts` / `departments` / `pic_mappings` (tidak bisa dinyatakan sebagai FK tunggal MySQL). Validasi dilakukan dalam service dan audit yang selalu dipanggil pada transaksi database yang sama. Beberapa kardinalitas konseptual bersifat opsional, seperti `origin_import_batch_id` pada transaksi hasil input web.

---

## 3. Spesifikasi lengkap 17 tabel

Keterangan: **PK** primary key; **FK** foreign key; **UQ** unique; **NN** not null; **?** nullable; **DEF** default.

### 3.1 `reports` — satu laporan per bulan/tahun

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK, UUID |
| `year` | SMALLINT UNSIGNED | NN, tahun laporan |
| `month` | TINYINT UNSIGNED | NN, 1–12 |
| `created_at` | DATETIME(3) | NN, UTC |
| `updated_at` | DATETIME(3) | NN, UTC |

**Constraint:** `UNIQUE(year, month)`, CHECK bulan 1–12 (MySQL 8.0.16+). Satu buku KOP Pusat untuk v1; jika kelak ada beberapa buku kas, tambah dimensi book/cashbook dan revisi constraint ini.

### 3.2 `transactions` — record terkini untuk Explorer

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK, UUID; tidak berubah setelah revisi |
| `report_id` | CHAR(36) | FK → reports.id, NN |
| `transaction_date` | DATE | NN, tanggal asli transaksi (bisa bulan sebelumnya untuk saldo awal) |
| `period` | VARCHAR(20) | NN, nilai dari file (mis. I, II); tidak diturunkan dari tanggal |
| `record_type` | ENUM('transaction','opening_balance') | NN, DEF transaction |
| `pic_name` | VARCHAR(150) | ?, nama PIC terstandar saat dicatat |
| `department_id` | CHAR(36) | FK → departments.id, ? untuk opening balance |
| `department_name_snapshot` | VARCHAR(150) | ?, nama departemen yang dipakai saat dicatat |
| `account_id` | CHAR(36) | FK → accounts.id, ? hanya bila saldo awal tak punya kode akun yang dipetakan |
| `account_code_snapshot` | VARCHAR(40) | ?, kode saat dicatat (termasuk '0' bila sumber memang memakai kode 0) |
| `account_name_snapshot` | VARCHAR(180) | ?, nama saat dicatat; edit master tidak menimpa snapshot |
| `description` | TEXT | NN, keterangan transaksi |
| `reference_no` | VARCHAR(120) | ?, tidak UNIQUE |
| `depo_cabang` | VARCHAR(150) | ?, Depo/Cabang dari KOP; `NULL` bila file tidak memuat kolomnya |
| `debit` | DECIMAL(18,2) | NN, DEF 0.00 |
| `credit` | DECIMAL(18,2) | NN, DEF 0.00 |
| `reported_balance` | DECIMAL(18,2) | ?, nilai saldo dari Excel, bukan hitungan terpaksa |
| `initial_fingerprint` | CHAR(64) | NN, hash data pada versi pertama |
| `current_fingerprint` | CHAR(64) | NN, hash kondisi terkini; tidak UNIQUE |
| `revision_fingerprint` | CHAR(64) | NN, hash kandidat berdasar field relatif stabil (lihat §4) |
| `fingerprint_scheme` | SMALLINT UNSIGNED | NN, DEF 1, versi aturan hash |
| `version` | INT UNSIGNED | NN, DEF 1, naik saat ada perubahan/soft delete/restore |
| `origin_import_batch_id` | CHAR(36) | FK → import_batches.id, ? untuk transaksi dibuat di web |
| `deleted_at` | DATETIME(3) | ?, soft delete |
| `created_at` | DATETIME(3) | NN |
| `updated_at` | DATETIME(3) | NN |

**Constraint & policy:**
- `debit`/`credit` normalnya tidak negatif dan tidak keduanya positif pada transaksi biasa. Negative adjustment/baris tak lazim masuk review sebelum commit (jangan hilangkan nilai mentah).
- `opening_balance` **tidak dihitung sebagai pemasukan operasional**, walaupun angka awal berasal dari kolom debit. Hanya boleh satu record saldo awal **aktif** per `report_id`.
- Untuk MySQL dapat ditegakkan UNIQUE saldo awal aktif dengan *generated column* opsional pada migration: `active_opening_report_id = CASE WHEN record_type = 'opening_balance' AND deleted_at IS NULL THEN report_id ELSE NULL END`, lalu `UNIQUE(active_opening_report_id)`; perlu diuji kompatibilitas migrasinya. Tetap lakukan pemeriksaan layanan/transaksi database.
- Minimal `account_id` wajib untuk `record_type='transaction'`; master nonaktif boleh tetap direferensikan oleh transaksi lama, tetapi tidak menjadi pilihan baru tanpa resolusi.
- Indeks `report_id, period, transaction_date`, `account_id`, `department_id`, `reference_no`, `current_fingerprint`, `revision_fingerprint`, `origin_import_batch_id`, `deleted_at`.

### 3.3 `transaction_revisions` — log append-only semua perubahan transaksi

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `transaction_id` | CHAR(36) | FK → transactions.id, NN |
| `version` | INT UNSIGNED | NN, nilai version **setelah** aksi |
| `action` | ENUM('create','update','overwrite','soft_delete','restore','rollback') | NN |
| `source` | ENUM('web','import','rollback') | NN |
| `before_data` | JSON | ?, snapshot sebelum aksi; NULL pada create |
| `after_data` | JSON | NN, snapshot kondisi setelah aksi termasuk status delete |
| `previous_fingerprint` | CHAR(64) | ?, hash versi sebelumnya |
| `new_fingerprint` | CHAR(64) | NN, hash setelah perubahan |
| `import_row_id` | CHAR(36) | FK → import_rows.id, ? ketika bukan perubahan Excel |
| `access_session_id` | CHAR(36) | FK → access_sessions.id, NN untuk aksi pengguna |
| `actor_label_snapshot` | VARCHAR(180) | NN, label akun atau penerima link pada saat aksi; bukan identitas orang terverifikasi |
| `compensates_revision_id` | CHAR(36) | FK self, ?, jika aksi merupakan kompensasi rollback |
| `reason` | TEXT | ?, alasan / catatan |
| `created_at` | DATETIME(3) | NN |

**Constraint:** UQ `(transaction_id, version)`; indeks `(transaction_id, created_at)`, `import_row_id`, `compensates_revision_id`. Tabel append-only di level aplikasi (tidak ada update/delete endpoint). Perubahan saldo awal pun tercatat di sini.

### 3.4 `import_batches` — satu aktivitas import resmi

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `report_id` | CHAR(36) | FK → reports.id, ? ketika belum selesai menentukan laporan, wajib saat commit |
| `filename` | VARCHAR(255) | NN, nama file yang diterima |
| `file_sha256` | CHAR(64) | NN, hash byte file; **tidak UNIQUE** |
| `file_size_bytes` | BIGINT UNSIGNED | NN |
| `sheet_name` | VARCHAR(255) | ?, sheet pilihan/deteksi |
| `header_row` | INT UNSIGNED | ?, baris header 1-based |
| `column_mapping` | JSON | ?, mapping nama field → sumber kolom/header |
| `status` | ENUM('processing','review','committed','failed','cancelled','partially_rolled_back','rolled_back') | NN |
| `validation_summary` | JSON | ?, jumlah baris, masalah, totals, dan rekonsiliasi |
| `review_version` | INT UNSIGNED | NN, DEF 1, optimistic concurrency untuk keputusan review |
| `review_config` | JSON | ?, resolusi master, override dan catatan review |
| `reviewed_at` | DATETIME(3) | ?, waktu keputusan review terakhir |
| `rollback_revision` | INT UNSIGNED | NN, DEF 0, versi preview dan eksekusi rollback |
| `reconciliation_status` | ENUM('matched','mismatch','unverifiable','not_available') | NN, DEF not_available |
| `total_rows` | INT UNSIGNED | NN, DEF 0, baris kandidat data yang diperiksa |
| `inserted_count` | INT UNSIGNED | NN, DEF 0 |
| `updated_count` | INT UNSIGNED | NN, DEF 0 |
| `skipped_count` | INT UNSIGNED | NN, DEF 0 |
| `rejected_count` | INT UNSIGNED | NN, DEF 0 |
| `color` | CHAR(7) | NN, `#RRGGBB`, warna asal batch |
| `initiated_by_user_id` | CHAR(36) | FK → users.id, ?, jika jalur login |
| `initiated_by_share_link_id` | CHAR(36) | FK → share_links.id, ?, jika jalur share |
| `access_session_id` | CHAR(36) | FK → access_sessions.id, NN ketika mulai proses |
| `actor_label_snapshot` | VARCHAR(180) | NN, nama jalur/sesi saat dimulai |
| `rollback_summary` | JSON | ?, hasil percobaan rollback dan konflik |
| `rollback_session_id` | CHAR(36) | FK → access_sessions.id, ? sesi yang menyetujui rollback |
| `created_at` | DATETIME(3) | NN |
| `updated_at` | DATETIME(3) | NN |
| `committed_at` | DATETIME(3) | ? |
| `rolled_back_at` | DATETIME(3) | ? pada rollback penuh |

**Aturan:** untuk batch yang dimulai dari user login, simpan `initiated_by_user_id`; untuk batch dari share, simpan `initiated_by_share_link_id`. Tepat salah satu jalur non-null. Nama penerima **sekadar label pemegang tautan**. File yang sama boleh diupload ulang. Untuk v1 satu batch ditujukan pada satu sheet dan satu bulan/tahun laporan; jika nanti impor multiperiode lintas bulan dibutuhkan, pecah batch secara eksplisit, jangan diam-diam digabung.

### 3.5 `import_rows` — jejak baris Excel per batch

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `import_batch_id` | CHAR(36) | FK → import_batches.id, NN |
| `row_number` | INT UNSIGNED | NN, indeks baris Excel 1-based |
| `row_type` | ENUM('transaction','opening_balance','invalid') | NN; rekap bawah ada di batch summary, bukan transaksi |
| `raw_data` | JSON | NN, nilai asli yang terbaca termasuk string dan cached formula value |
| `normalized_data` | JSON | ?, nilai kanonis setelah mapping dan resolusi master |
| `exact_fingerprint` | CHAR(64) | ?, tidak ada jika gagal parse |
| `revision_fingerprint` | CHAR(64) | ?, kandidat revisi |
| `match_status` | ENUM('new','exact_duplicate','historical_match','period_candidate','amount_candidate','ambiguous','invalid') | NN |
| `match_details` | JSON | ?, kandidat ID dan alasan saat match ganda; tidak hanya satu ID |
| `matched_transaction_id` | CHAR(36) | FK → transactions.id, ?, kandidat tunggal jika ada |
| `transaction_id` | CHAR(36) | FK → transactions.id, ?, transaksi akhir yang terhubung |
| `decision` | ENUM('pending','insert','insert_as_new','skip','keep_database','overwrite','reject') | NN, DEF pending |
| `decided_by_session_id` | CHAR(36) | FK → access_sessions.id, ? pengambil keputusan bila bukan sesi awal |
| `decided_at` | DATETIME(3) | ? |
| `validation_issues` | JSON | ?, daftar masalah, warning, dan perbaikan |
| `rollback_state` | ENUM('not_applicable','pending','reverted','blocked') | NN, DEF not_applicable |
| `created_at` | DATETIME(3) | NN |

**Constraint:** UQ `(import_batch_id, row_number)`; indeks `exact_fingerprint`, `transaction_id`, `match_status`, `rollback_state`. Setiap baris kandidat yang diproses tercatat termasuk skip. Baris footer/rekap dan coretan di luar batas tabel tidak menjadi `import_rows`; total footer yang berhasil dikenali ada dalam `validation_summary`.

### 3.6 `departments` — master departemen

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `name` | VARCHAR(150) | NN, nama tampil |
| `normalized_name` | VARCHAR(150) | NN, kunci normalisasi |
| `is_active` | BOOLEAN/TINYINT(1) | NN, DEF 1 |
| `version` | INT UNSIGNED | NN, DEF 1 |
| `created_at` | DATETIME(3) | NN |
| `updated_at` | DATETIME(3) | NN |

**Constraint:** UQ `normalized_name` untuk master **aktif maupun nonaktif**, agar penambahan ulang menawarkan restore, bukan duplikasi.

### 3.7 `accounts` — master kode dan nama akun

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `code` | VARCHAR(40) | NN, simpan sebagai teks, termasuk `0` / kode dengan tanda hubung |
| `name` | VARCHAR(180) | NN |
| `is_active` | BOOLEAN/TINYINT(1) | NN, DEF 1 |
| `version` | INT UNSIGNED | NN, DEF 1 |
| `created_at` | DATETIME(3) | NN |
| `updated_at` | DATETIME(3) | NN |

**Constraint:** UQ `code`; kode akun diperlakukan identitas stabil, perubahan kode harus jadi operasi terkontrol (bukan rename biasa). Nama berbeda pada kode sama → modal resolusi, default gunakan nama DB; sumber nama Excel tetap ada di `import_rows.raw_data`. Kode `0` **tidak otomatis** menentukan `opening_balance` jika konteks baris tidak cocok.

### 3.8 `pic_mappings` — referensi pasangan literal PIC → departemen

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `name` | VARCHAR(150) | NN, PIC literal |
| `normalized_name` | VARCHAR(150) | NN, kunci pencocokan |
| `department_id` | CHAR(36) | FK → departments.id, NN |
| `is_active` | BOOLEAN/TINYINT(1) | NN, DEF 1 |
| `version` | INT UNSIGNED | NN, DEF 1 |
| `created_at` | DATETIME(3) | NN |
| `updated_at` | DATETIME(3) | NN |

**Constraint:** UQ `(normalized_name, department_id)`; nama PIC saja **bukan** identitas karyawan. Nama sama boleh berbeda departemen. Nama dan departemen sama ditawarkan sebagai entri yang sudah ada.

### 3.9 `master_revisions` — audit master secara gabungan

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `entity_type` | ENUM('account','department','pic_mapping') | NN |
| `entity_id` | CHAR(36) | NN, referensi polimorfik |
| `version` | INT UNSIGNED | NN, versi master setelah aksi |
| `action` | ENUM('create','update','deactivate','restore','rollback') | NN |
| `source` | ENUM('web','import','rollback') | NN |
| `before_data` | JSON | ?, NULL jika create |
| `after_data` | JSON | NN |
| `import_batch_id` | CHAR(36) | FK → import_batches.id, ? |
| `import_row_id` | CHAR(36) | FK → import_rows.id, ? |
| `access_session_id` | CHAR(36) | FK → access_sessions.id, NN untuk aksi pengguna |
| `actor_label_snapshot` | VARCHAR(180) | NN |
| `compensates_revision_id` | CHAR(36) | FK self, ? untuk rollback |
| `reason` | TEXT | ? |
| `created_at` | DATETIME(3) | NN |

**Constraint:** UQ `(entity_type, entity_id, version)`. Keutuhan polimorfik dijaga oleh layanan/tes. Hanya izin `masters.manage` yang dapat mengganti master; `imports.create` saja tidak cukup.

### 3.10 `users` — akun pengelola yang login

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `username` | VARCHAR(80) | NN, UQ |
| `display_name` | VARCHAR(150) | NN |
| `password_hash` | VARCHAR(255) | NN, Argon2id atau bcrypt sesuai kebijakan |
| `is_active` | BOOLEAN/TINYINT(1) | NN, DEF 1 |
| `last_login_at` | DATETIME(3) | ? |
| `created_at` | DATETIME(3) | NN |
| `updated_at` | DATETIME(3) | NN |

**Aturan:** Admin dibuat melalui bootstrap/seed aman; **tidak ada register publik**. Saat akun pengelola awal dibuat, permission aktif semua sesuai pilihan user. Jangan otomatis memberikan semua permission kepada akun yang dibuat lewat input sembarang.

### 3.11 `permissions` — katalog permission

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `code` | VARCHAR(100) | NN, UQ, mis. `imports.create` |
| `name` | VARCHAR(120) | NN, label tampilan |
| `description` | VARCHAR(255) | ?, keterangan aksi |
| `can_assign_to_share` | BOOLEAN/TINYINT(1) | NN, DEF 1; false untuk permission administratif tertentu |
| `created_at` | DATETIME(3) | NN |

**Seed awal (contoh final v1):**
- `explorer.view`, `explorer.sandbox`, `explorer.export`
- `imports.create`, `imports.history.view`, `imports.rollback`
- `transactions.create`, `transactions.edit`, `transactions.overwrite`, `transactions.delete`, `transactions.restore`
- `masters.manage`, `audit.view`, `views.manage`, `shares.manage`, `users.permissions.manage`

`shares.manage` dan `users.permissions.manage` tidak dapat diberikan ke link pada v1, agar share token tidak dapat memperluas dirinya sendiri atau membuat tautan administratif lain. Permission import tidak otomatis berarti boleh overwrite; `imports.rollback` juga berbeda.

### 3.12 `user_permissions` — hak akun login

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `user_id` | CHAR(36) | FK → users.id, NN |
| `permission_id` | CHAR(36) | FK → permissions.id, NN |
| `created_at` | DATETIME(3) | NN |

**Constraint:** UQ `(user_id, permission_id)`. Tidak perlu tabel roles.

### 3.13 `saved_views` — konfigurasi tampilan, bukan salinan transaksi

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `owner_user_id` | CHAR(36) | FK → users.id, NN |
| `name` | VARCHAR(160) | NN |
| `description` | TEXT | ? |
| `view_config` | JSON | NN, filter awal, sorting, visible columns, mode tabel/grafik/pivot |
| `version` | INT UNSIGNED | NN, DEF 1 |
| `deleted_at` | DATETIME(3) | ?, sembunyikan/arsipkan tanpa hard delete |
| `created_at` | DATETIME(3) | NN |
| `updated_at` | DATETIME(3) | NN |

**Aturan:** Saved View mandiri dan dapat dipakai banyak share links. Perubahan view mengubah **default UI live**, tetapi **tidak memperluas batas akses** yang dipasang pada share link.

### 3.14 `share_links` — undangan bertoken + scope data

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK; identitas publik/audit berbeda dari secret token |
| `token_hash` | CHAR(64) | NN, UQ, hash secret token random berentropi tinggi |
| `recipient_label` | VARCHAR(160) | NN, kepada siapa link ditujukan |
| `created_by_user_id` | CHAR(36) | FK → users.id, NN |
| `saved_view_id` | CHAR(36) | FK → saved_views.id, ?, link umum boleh tanpa view |
| `scope_type` | ENUM('all','report') | NN, DEF all |
| `scope_report_id` | CHAR(36) | FK → reports.id, ?; wajib untuk scope report |
| `expires_at` | DATETIME(3) | ?, NULL **hanya boleh** untuk hak read-only + sandbox/export |
| `revoked_at` | DATETIME(3) | ?, penonaktifan akses |
| `last_used_at` | DATETIME(3) | ?, metadata aktivitas terakhir |
| `created_at` | DATETIME(3) | NN |
| `updated_at` | DATETIME(3) | NN |

**Aturan:** backend memvalidasi kecocokan scope dengan setiap query, detail, search, dan export. `scope_type='all'` → `scope_report_id NULL`; `scope_type='report'` → wajib ada. Token tidak disimpan mentah di DB. Saat link pertama diakses, tukar secret ke sesi cookie `HttpOnly`/`Secure`/`SameSite`, singkirkan secret dari URL, dan hindari referrer/leak. Pembuat & label penerima dicatat, **bukan bukti pasti identitas manusia**. Share link dapat dicabut/dirotasi kapan pun. Share dengan mutasi (`imports.create`, `transactions.overwrite`, dsb.) harus memiliki expiry; perlu pemeriksaan permission khusus saat pembuatan dan saat penggunaan.

### 3.15 `share_link_permissions` — permissions sebuah tautan

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `share_link_id` | CHAR(36) | FK → share_links.id, NN |
| `permission_id` | CHAR(36) | FK → permissions.id, NN |
| `created_at` | DATETIME(3) | NN |

**Constraint:** UQ `(share_link_id, permission_id)`; `explorer.view` selalu dimiliki setiap share link; share dapat memegang `explorer.sandbox` tanpa `imports.create`. Perubahan permission efektif segera pada sesi yang masih aktif karena otorisasi selalu memeriksa keadaan link terkini.

### 3.16 `access_sessions` — sesi dari login ataupun share token

| Kolom | MySQL | Aturan / makna |
|---|---|---|
| `id` | CHAR(36) | PK |
| `access_type` | ENUM('user','share') | NN |
| `user_id` | CHAR(36) | FK → users.id, ? |
| `share_link_id` | CHAR(36) | FK → share_links.id, ? |
| `session_token_hash` | CHAR(64) | NN, UQ, hash cookie/session credential |
| `refresh_token_hash` | CHAR(64) | ?, UQ jika memakai pasangan refresh rotating |
| `expires_at` | DATETIME(3) | NN, expiry sesi pendek |
| `refresh_expires_at` | DATETIME(3) | ?, batas maksimal refresh |
| `last_seen_at` | DATETIME(3) | ? |
| `revoked_at` | DATETIME(3) | ? |
| `created_at` | DATETIME(3) | NN |

**Constraint:** `access_type='user'` → `user_id` terisi dan `share_link_id` NULL; `access_type='share'` → sebaliknya. Session tidak membuktikan manusia asli; ia membuktikan **credential/jalur akses** yang digunakan. Share link tanpa expiry tetap **tidak** berarti session tanpa expiry. Refresh token dirotasi dan disimpan hanya dalam bentuk hash. Session lama tetap direferensikan audit, meskipun telah dicabut/kedaluwarsa.


### 3.17 `access_audit_logs` — audit append-only untuk hak akses

Tabel ini **tidak** berisi raw secret share token, session credential, atau password hash. Pembuatan, edit permission/scope, expiry, revoke, rotate, dan perubahan permission user harus menghasilkan event audit dalam DB transaction yang sama dengan aksi utamanya.

| Field | Tipe | Constraint / fungsi |
|---|---|---|
| `id` | CHAR(36) | PK, UUID |
| `event_type` | VARCHAR(60) | NN, kode allowlist, mis. `share.created`, `share.permissions_updated`, `share.scope_updated`, `share.expiry_updated`, `share.revoked`, `share.rotated`, `user.permissions_updated` |
| `share_link_id` | CHAR(36) | FK → `share_links.id`, ?; ditetapkan bila subjeknya share link |
| `target_user_id` | CHAR(36) | FK → `users.id`, ?; ditetapkan bila subjeknya user |
| `performed_by_user_id` | CHAR(36) | FK → `users.id`, NN untuk aksi akun login; nullable hanya untuk bootstrap sistem |
| `access_session_id` | CHAR(36) | FK → `access_sessions.id`, NN untuk aksi pengguna; nullable hanya untuk bootstrap sistem |
| `actor_label_snapshot` | VARCHAR(180) | NN, label pelaku dari konteks server, tidak dipercaya dari body |
| `before_data` | JSON | ?, metadata/permission codes sebelum perubahan, tanpa rahasia |
| `after_data` | JSON | ?, metadata/permission codes sesudah perubahan, tanpa rahasia |
| `reason` | TEXT | ?, alasan jika diberikan atau diwajibkan |
| `request_id` | VARCHAR(100) | ?, korelasi ke aplikasi/log server |
| `created_at` | DATETIME(3) | NN, waktu event UTC |

**CHECK konseptual:** persis satu dari `share_link_id` / `target_user_id` terisi. Pastikan nilai target tidak berubah/hilang setelah aksi (FK `RESTRICT`). Untuk event rutin, `access_session_id` dan `performed_by_user_id` wajib tersedia; event bootstrap diberi actor `system/bootstrap` dengan pengecualian eksplisit. Tidak ada endpoint UPDATE/DELETE pada tabel audit.

**Batasan audit:** label penerima share bukan bukti manusia yang memakai tautan. Riwayat pemakaian link dilacak melalui `access_sessions` / `import_batches`; `access_audit_logs` berisi *perubahan konfigurasi akses*. Pembuatan atau rotasi token hanya mencatat ID, metadata dan status, tidak pernah nilai secret/token hash dalam `before_data`/`after_data`.

---

## 4. Skema fingerprint dan aturan identifikasi

### `exact_fingerprint` (scheme 1)

Bentuk canonical JSON dengan key dan urutan tetap:

```json
{
  "scheme": 1,
  "report": "2026-04",
  "transaction_date": "2026-04-10",
  "period": "I",
  "record_type": "transaction",
  "pic_name": "YUDI",
  "department_id": "<UUID master terkait>",
  "account_code": "6100-5008",
  "description": "PRINT DOKUMEN",
  "reference_no": "GWBKK_GW2604001",
  "debit": "0.00",
  "credit": "25000.00"
}
```

`SHA256(serializeCanonical(...))` disimpan pada fingerprint (contoh JSON di atas **bukan** hash). Nama akun tidak masuk hash bila kode akun sama. `reported_balance` juga tidak masuk. `depo_cabang` ikut fingerprint saat terisi; saat kosong field dilewati agar fingerprint transaksi lama tetap cocok. Gunakan canonical Unicode normalization, trim/spasi ganda, aturan case, format tanggal/nominal konstan dan jangan memotong karakter bermakna sembarangan. Fallback master dari nama harus selesai **sebelum** hitung hash final untuk import resmi.

### `revision_fingerprint`

Berdasar atribut yang relatif tetap: `scheme, report, transaction_date, record_type, pic_name, department_id, account_code, description, reference_no`, dan `depo_cabang` bila terisi (mengabaikan `period`, `debit`, `credit`, serta saldo). **Ini hanya indeks untuk menemukan kandidat**, bukan putusan bahwa dua baris satu transaksi.

### Urutan klasifikasi

1. Jika ada `kop_transaction_id` dan `kop_version` dari export KOP, cari ID dan cek versinya; tetap verifikasi data dan `scope`.
2. Exact cocok ke versi aktif: `exact_duplicate` (jika ada beberapa transaksi identik, tampilkan kandidat ganda).
3. Exact cocok dengan `transaction_revisions`: `historical_match` (jelaskan waktu serta versi terakhir).
4. Kunci kandidat cocok dan perbedaan hanya `period`: `period_candidate`.
5. Kunci kandidat cocok dan perbedaan hanya nilai `debit`/`credit`: `amount_candidate`.
6. Banyak kandidat / perubahan beberapa field: `ambiguous`, butuh review.
7. Tidak cocok: `new`.
8. Untuk Excel **tanpa ID stabil**, tanggal berbeda → **default transaksi baru**, meskipun atribut lain mirip. Untuk file ber-ID dari export, perubahan tanggal dapat menjadi revisi dengan pemeriksaan versi.

Tidak ada auto-overwrite. `new` tetap direview dan disimpan oleh pemilik permission. Duplikat exact umumnya default skip, tetapi admin dapat memilih `insert_as_new` bila dua transaksi sah kebetulan identik. Deteksi duplikat juga dilakukan antarbaris pada **batch yang sama**, bukan hanya terhadap database.

### Saldo awal dan rekonsiliasi

- Satu opening balance aktif per laporan bulan/tahun (dipisahkan dari debet operasional dalam statistik). Saat commit/edit/restore gunakan lock pada `reports` lalu cek opening balance aktif, agar dua proses bersamaan tidak membuat saldo awal ganda. Jika diperlukan enforce di DB dengan generated nullable key + UNIQUE.
- Boleh datang dari tanggal bulan sebelumnya. Saat input terlambat/parsial, tidak memaksakan calculated balance atau menyatakan saldo final valid.
- `reported_balance` tetap snapshot sumber, edit nominal tidak menimpa nilai saldo pada baris sesudahnya.
- Rekap baris footer dicek terhadap **cakupan file**. Jika melibatkan saldo awal yang tercantum sebagai debit, metode total disesuaikan dengan definisi rekap pada file. Jika file parsial tetapi rekap tampaknya kumulatif, gunakan `unverifiable` dan tampilkan alasan; jangan menyebut salah otomatis.

## 5. Import commit, Safe Rollback, dan master audit

### Prosedur import resmi

1. Terima file dan catat metadata batch; deteksi sheet/header/mapping; pilih manual jika tidak pasti.
2. Parse ke nilai tersimpan atau cached formula value; formula tanpa nilai cache harus menimbulkan warning/manual correction, **jangan** mengklaim parser menjalankan semua rumus Excel.
3. Validasi struktur, baris transaksi, saldo awal, rekap footer; penyelesaian kode/nama master (default gunakan nama database bila nama akun berbeda).
4. Klasifikasikan hash terhadap kondisi DB dan riwayat. Setiap baris punya `match_status`, calon ID, dan keputusan jelas.
5. Tepat sebelum commit: periksa permission, scope, version, perubahan master dan status sesi kembali.
6. Dalam transaksi MySQL tunggal: terapkan master beserta `master_revisions` jika disetujui; insert/overwrite transaksi; tulis `transaction_revisions` dan hasil `import_rows`; set `import_batches.status='committed'`.
7. Satu kegagalan berarti seluruh **commit** gagal tanpa menyimpan perubahan transaksi sebagian. Batch review/audit awal boleh sudah ada sebelumnya.

### Safe Rollback

- Preview klasifikasi setiap efek batch: `safe`, `blocked`, `not_applicable`.
- `insert` yang belum diedit dan tidak punya dependensi penting dari batch lain → soft delete (revision `rollback`).
- `overwrite` yang belum diubah lagi → kembalikan snapshot lama melalui revision kompensasi.
- Sudah diedit, menjadi referensi bagi operasi lain, atau master telah diubah lagi → review manual, **jangan** rollback otomatis.
- Efek master: rename lama yang masih menjadi versi terkini boleh dikompensasi; master baru yang sudah terpakai di luar batch tidak otomatis dinonaktifkan.
- Rollback semua baris aman disimpan atomik, lalu `partially_rolled_back` bila masih ada blokir; `rolled_back` bila seluruh efek yang relevan telah dikompensasi.
- `import_batches` dan seluruh `import_rows` tetap tersimpan; hubungan revisi yang membatalkan revisi lama lewat `compensates_revision_id`.

## 6. Query/permission/scope kontrak yang wajib dihormati

- Semua API Explorer (termasuk chart, pivot, export, detail, search) menerapkan `share_links.scope_type` di **server**. Saved View hanya mengisi pengaturan awal UI.
- Share read-only permanen hanya permission pembacaan (`explorer.view`, `explorer.sandbox`, opsional `explorer.export`, `imports.history.view` jika disetujui). Tidak dapat menghasilkan link baru dan tidak boleh mengubah DB.
- Link yang diberi `imports.create` boleh langsung commit data **baru** setelah validasi. Overwrite memerlukan `transactions.overwrite` terpisah; operasi terhadap laporan di luar scope ditolak.
- `transactions.delete` dan `transactions.restore` terpisah. Tempat Sampah menampilkan data `deleted_at IS NOT NULL` untuk sesi yang berizin.
- Temporary Excel Explorer tidak boleh diam-diam menulis `import_batches`, master, atau transactions; data disimpan React state/memory. Jika pengguna menekan "Import Resmi", file harus melewati pemeriksaan backend dan permission import.
- Audit batch/riwayat menampilkan akun login **atau** label share link plus ID-nya dan siapa pembuat tautan; label tidak merupakan verifikasi identitas individu.

## 7. Indeks utama, FK, dan urutan migration

### Indeks minimum

- `reports`: UQ `(year,month)`.
- `transactions`: `(report_id,period,transaction_date)`, `(report_id,deleted_at)`, `(account_id)`, `(department_id)`, `(reference_no)`, `(current_fingerprint)`, `(revision_fingerprint)`, `(origin_import_batch_id)`; **tidak UQ** fingerprint.
- `transaction_revisions`: UQ `(transaction_id,version)`; `(transaction_id,created_at)`.
- `import_batches`: `(report_id,status,created_at)`, `(file_sha256)`, `(initiated_by_share_link_id)`.
- `import_rows`: UQ `(import_batch_id,row_number)`, `(transaction_id)`, `(exact_fingerprint)`, `(match_status)`.
- `departments`: UQ `(normalized_name)`.
- `accounts`: UQ `(code)`.
- `pic_mappings`: UQ `(normalized_name,department_id)`.
- `master_revisions`: UQ `(entity_type,entity_id,version)`; `(import_batch_id)`.
- `users`: UQ `(username)`.
- `permissions`: UQ `(code)`.
- `user_permissions`: UQ `(user_id,permission_id)`.
- `saved_views`: `(owner_user_id,deleted_at)`.
- `share_links`: UQ `(token_hash)`; `(created_by_user_id,revoked_at)`, `(saved_view_id)`, `(scope_report_id)`.
- `share_link_permissions`: UQ `(share_link_id,permission_id)`.
- `access_sessions`: UQ `(session_token_hash)`; UQ `(refresh_token_hash)` (NULL boleh berulang), `(user_id)`, `(share_link_id)`, `(expires_at,revoked_at)`.
- `access_audit_logs`: `(share_link_id,created_at)`, `(target_user_id,created_at)`, `(access_session_id)`, `(event_type,created_at)`. Audit tidak di-*unique* berdasarkan jenis event.

### Urutan migration yang menghindari circular FK

1. `reports`, `departments`, `accounts`, `users`, `permissions`.
2. `pic_mappings`, `user_permissions`, `saved_views`, `share_links`, `share_link_permissions`, `access_sessions`, **`access_audit_logs`** (sesudah users/share_links/access_sessions).
3. `import_batches` (tanpa FK ke transactions), `transactions` (FK origin batch), `import_rows` (FK transaction), `transaction_revisions`, `master_revisions`.
4. Tambahkan FK `import_rows` / `transaction_revisions` yang berpotensi bersiklus melalui `ALTER TABLE` sesuai urutan; atau definisikan null FK setelah kedua tabel tersedia.
5. Tambahkan indeks unik, CHECK, generated column saldo awal aktif jika dipakai, seed permissions, dan seed satu akun pengelola melalui jalur rahasia/environment.

## 8. Checklist pengujian penerimaan database

- [ ] File periode I lalu file kumulatif I+II tidak menggandakan transaksi yang cocok.
- [ ] File periode II terpisah dapat menambah transaksi tanpa menuntut file periode I.
- [ ] Nama akun beda tetapi kode sama → default nama database; sumber Excel tetap tersimpan.
- [ ] Dua baris identik yang sah dapat dipertahankan sebagai dua transaksi berbeda via keputusan manual.
- [ ] Selisih hanya periode di tanggal sama → kandidat revisi; tanggal beda tanpa ID → record baru.
- [ ] Data sama dengan versi historis → label "pernah diedit" bukan record baru diam-diam.
- [ ] Edit transaksi dari web menaikkan versi; file ber-ID lawas tidak bisa overwrite tanpa review.
- [ ] Revisi nominal tidak menimpa saldo sumber transaksi berikutnya.
- [ ] Batch rollback hanya membatalkan efek aman, mempertahankan edit selanjutnya, dan mencatat revision kompensasi.
- [ ] Master nonaktif dapat diaktifkan kembali tanpa duplikasi dan riwayat tetap ada.
- [ ] Reader permanen boleh sandbox, tetapi API import/edit/overwrite ditolak.
- [ ] Share report April tidak dapat query/detail/export data Mei meskipun frontend diubah.
- [ ] Share link dengan import mencatat share link ID, label penerima, pembuat link, sesi, dan batch.
- [ ] Perubahan Saved View tidak memperluas scope share link.
- [ ] Tempat Sampah menampilkan dan memulihkan transaksi tanpa hard delete.
- [ ] Grant/revoke/rotate share serta ubah permission akun menghasilkan `access_audit_logs` tanpa token rahasia; audit gagal → mutasi ikut rollback.
- [ ] Draft import kedaluwarsa direduksi datanya tanpa merusak audit batch committed.
- [ ] Rekap mismatch perlu izin override + alasan; default tidak bisa commit.
- [ ] Simulasi Excel lokal tidak membuat record database sama sekali.

## 9. Risiko yang masih perlu diuji saat implementasi (bukan blocker konsep)

- Excel nyata bisa berisi rumus tanpa cached value, header bercampur dan coretan tak terstruktur: wajib diuji lewat data dummy yang menyerupai struktur aslinya.
- Rekap bawah tabel dapat merujuk total kumulatif yang tidak sebanding langsung dengan file parsial; backend harus dapat menghasilkan `unverifiable`.
- Nilai `record_type='opening_balance'` dan kemampuan mendeteksi baris opening perlu aturan domain berdasar beberapa indikator, **bukan** berdasarkan kode akun `0` semata.
- SHA dari field kandidat sengaja dapat menimbulkan banyak kemungkinan; `match_details` dan review manusia tetap penting.
- Keamanan link token mutasi membutuhkan expiry, revoke cepat, session refresh terkontrol, rate limiting, audit dan perlindungan CSRF bila memakai cookie. Jangan menganggap link sebagai autentikasi identitas kuat.

**Kesimpulan:** 17 tabel menjadi baseline v1.1; fitur yang bertambah jangan otomatis menghasilkan tabel baru. Setelah pemeriksaan migration dan dummy-data tests, spesifikasi ini dapat diturunkan menjadi model Sequelize, migration, services, dan API contract.
