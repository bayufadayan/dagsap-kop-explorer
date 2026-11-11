# KOP Explorer — API Contract & Backend Architecture v1.1

**Tanggal:** 14 Oktober 2026  
**Status:** Baseline implementasi v1.1 — tersinkron dengan database 17 tabel; diuji terlebih dahulu menggunakan dummy Excel.  
**Acuan:** `KOP_EXPLORER_ERD_DATABASE_V1_1.md` (17 tabel), aturan frontend SPID, dan seluruh keputusan KOP Explorer.  
**Stack:** Node.js 22+, Express (ESM), Sequelize, MySQL 8+, Zod; frontend React + Vite + Bootstrap + Zustand + React Query + Axios.  
**Prinsip:** monolith modular, tanpa role, permission-based, tanpa register publik, tidak ada hard delete melalui API aplikasi.

## 1. Batasan dan prinsip

- KOP Pusat satu buku kas di v1; `reports` satu per (tahun, bulan). Satu import resmi memilih satu sheet dan satu report; laporan dapat diisi banyak import terpisah ataupun kumulatif.
- Import resmi dan preview menerima `.xlsx` serta `.xls`; preview mencari header di awal sheet atau setelah baris pembuka, memprioritaskan sheet bernama `KOP`, dan memperbolehkan kolom `Depo/Cabang` kosong.
- Nilai `period` selalu dari Excel atau input yang dikonfirmasi, **tidak diturunkan dari tanggal**.
- Database berisi state transaksi terkini; `transaction_revisions` append-only, `import_batches` dan `import_rows` mencatat provenance, `master_revisions` mencatat semua perubahan master.
- Identitas permanen transaksi adalah UUID; SHA-256 dipakai untuk kesamaan konten dan mencari kandidat revisi, bukan UNIQUE ID.
- `reported_balance` adalah snapshot nilai Excel dan tidak berubah otomatis saat transaksi lain diedit; opening balance tidak dihitung sebagai pemasukan operasional.
- Import dari share token yang mempunyai `imports.create` dapat menambah transaksi baru langsung setelah review; overwrite membutuhkan `transactions.overwrite`, edit membutuhkan `transactions.edit`, master mutation membutuhkan `masters.manage`.
- Tautan read-only boleh tanpa expiry, dengan `explorer.sandbox`; permission mutasi mengharuskan link memiliki masa berlaku. Semua share link memiliki label penerima wajib, pembuat, scope, revoke/rotasi, dan audit asal aktivitas; label bukan bukti identitas pelaku.
- Saved View hanya menyimpan pengaturan dan berbagi **Live View**, tidak menyalin data. Scope awal v1: `all` atau `report` (satu bulan/tahun); ditegakkan backend.
- Preview Excel sementara berada pada React state/memory browser; **tidak ada request import resmi**, tidak ada record database, dan tidak memvalidasi master database. Preview tetap melakukan parsing, mapping, dan validasi format dasar.

## 2. Arsitektur server

```text
HTTP Request
  -> middleware: requestId, security, CORS/CSRF, rateLimit
  -> authentication: login cookie / share-session cookie
  -> permission & reportScope
  -> route + Zod validation
  -> controller (HTTP only)
  -> service (aturan bisnis + transaksi DB)
  -> repository (query Sequelize)
  -> MySQL
```

**Tidak perlu** microservice, event bus, CQRS, atau generic base repository. Library Excel, matcher SHA, dan kalkulasi dibuat sebagai helper/service murni sesuai kebutuhan fitur. Controller tidak memuat query Sequelize ataupun bisnis import.

### Struktur backend yang direkomendasikan

```text
server/
  src/
    app.js
    server.js
    config/
      env.js
      database.js
    database/
      models/
      migrations/
      seeders/
    middlewares/
      authenticate.js
      authorize.js
      requireReportScope.js
      validate.js
      errorHandler.js
      csrfProtection.js
    features/
      auth/
        auth.routes.js
        auth.controller.js
        auth.service.js
        auth.repository.js
        auth.schema.js
      access/
        access.routes.js
        access.controller.js
        access.service.js
        access.repository.js
        access.schema.js
      reports/
        report.routes.js
        report.controller.js
        report.service.js
        report.repository.js
      transactions/
        transaction.routes.js
        transaction.controller.js
        transaction.service.js
        transaction.repository.js
        transaction.schema.js
      imports/
        import.routes.js
        import.controller.js
        import.service.js
        import.repository.js
        import.schema.js
        importFingerprint.helper.js
        excelParser.helper.js
        reconciliation.helper.js
        importRollback.service.js
      explorer/
        explorer.routes.js
        explorer.controller.js
        explorer.service.js
        explorer.repository.js
        explorer.schema.js
      masters/
        master.routes.js
        master.controller.js
        master.service.js
        master.repository.js
        master.schema.js
      views/
        view.routes.js
        view.controller.js
        view.service.js
        view.repository.js
        view.schema.js
      shares/
        share.routes.js
        share.controller.js
        share.service.js
        share.repository.js
        share.schema.js
      audit/
        audit.routes.js
        audit.controller.js
        audit.service.js
        audit.repository.js
      exports/
        export.routes.js
        export.controller.js
        export.service.js
    shared/
      errors/AppError.js
      utils/canonicalize.js
      utils/decimal.js
      utils/pagination.js
      services/audit.service.js
      helpers/accessScope.helper.js
  tests/
```

**Catatan:** folder/file dibuat hanya jika dipakai. `imports` boleh memecah service sesuai `prepare`, `commit`, `rollback` ketika ukurannya memang membutuhkan. Tidak perlu membuat file placeholder untuk semuanya pada hari pertama. Penyusunan frontend tetap satu React component per file, CSS terpisah, tanpa helper/konstanta top-level di file komponen.

## 3. Auth & permission (bukan role)

1. Admin di-bootstrap aman dari environment/seeder; tidak ada register publik. Permission awal Admin diberikan semuanya, bukan bypass auth.
2. Login Admin atau redeem share token menghasilkan **opaque session credentials** melalui cookie `HttpOnly; Secure; SameSite=Lax` (di HTTPS) dan record di `access_sessions`. Karena izin/scope harus bisa segera dicabut, tidak perlu bergantung pada JWT berisi izin statis.
3. Token share acak berentropi tinggi, hash-nya saja di `share_links`; sebaiknya secret didistribusikan dalam URL fragment (tidak terkirim di HTTP request URL), lalu dikirim ke endpoint redeem melalui HTTPS. Hapus secret dari address bar dengan `history.replaceState` segera setelah redeem.
4. Sesi browser memiliki expiry dan rotating refresh, **terpisah** dari expiry share link. Periksa revocation, permission dan scope terhadap DB pada request. Refresh tidak dapat memperpanjang hak melebihi masa berlaku link.
5. Request yang mengubah data memerlukan proteksi CSRF (validasi `Origin` + token CSRF / pola yang teruji), bukan hanya SameSite. Pembatasan CORS dan rate limit berlaku pada login, redeem, upload, dan ekspor.
6. `actorContext` dari middleware: `{accessSessionId, accessType, userId?, shareLinkId?, actorLabel, permissions[], scopeType, scopeReportId?}`. Service mengambil actor dari server, **bukan** dari body yang dikirim frontend.
7. Import history menyimpan sumber melalui user/session atau share-link/session beserta label snapshot. Mutasi permission/link dan audit `access_audit_logs` harus satu transaksi DB. Penerima tautan bertanggung jawab atas distribusi tautan menurut kebijakan, tetapi log tidak mengklaim membuktikan manusia pelaku.
8. Aksi `shares.manage`/`users.permissions.manage` tidak dapat diberikan melalui share link v1. Read-only perpetual link boleh `explorer.view`, `explorer.sandbox`, opsional `explorer.export`; tidak boleh mutasi.

### Kode permission v1

| Kode | Aksi |
|---|---|
| `explorer.view` | List/detail, search, ringkasan, chart, pivot |
| `explorer.sandbox` | Membuka fitur Excel sementara di frontend |
| `explorer.export` | Mengunduh Excel/CSV yang diizinkan |
| `imports.create` | Prepare/review/commit transaksi **baru** |
| `imports.history.view` | Riwayat dan detail batch yang boleh diakses |
| `imports.rollback` | Preview dan eksekusi Safe Rollback |
| `transactions.create` | Buat transaksi manual (bila UI nanti diaktifkan) |
| `transactions.edit` | Edit record melalui web |
| `transactions.overwrite` | Ganti transaksi lama melalui import |
| `transactions.delete` | Soft delete |
| `transactions.restore` | Restore |
| `masters.manage` | Buat/ubah/nonaktif/restore master, termasuk perubahan master dari import |
| `audit.view` | Riwayat revisi transaksi/master |
| `views.manage` | Buat/ubah Saved Views milik admin |
| `shares.manage` | Buat/cabut/rotasi share link |
| `users.permissions.manage` | Pengelolaan permission akun login |
| **`imports.validation.override` (tambahan yang disarankan)** | Konfirmasi import dengan rekap `mismatch` setelah alasan wajib. Bukan keharusan untuk `unverifiable` jika tidak ada indikasi kesalahan; tetap beri warning. |

`imports.validation.override` adalah **satu record pada tabel `permissions`**, bukan tabel baru. Defaultnya hanya diberikan kepada akun login Admin, bukan share link biasa; penggunaannya wajib menyertakan alasan dan dicatat dalam `import_batches.review_config`.

## 4. Konvensi API

- Base path: `/api/v1`.
- Body / result: JSON `snake_case` untuk konsistensi kolom database; frontend melakukan mapping bila perlu.
- Standar sukses:

```json
{
  "success": true,
  "message": "Transaksi berhasil diperbarui",
  "data": {"id": "uuid", "version": 3},
  "meta": {"request_id": "req-uuid"}
}
```

- Standar gagal:

```json
{
  "success": false,
  "error": {
    "code": "IMPORT_STALE_REVIEW",
    "message": "Hasil review sudah berubah. Jalankan pemeriksaan ulang.",
    "details": {"batch_id": "uuid"}
  },
  "meta": {"request_id": "req-uuid"}
}
```

- Status umum: 200 GET/update; 201 create; 204 logout; 400 invalid request; 401 unauthenticated; 403 no permission/out of scope; 404 not found (termasuk resource luar scope bila tidak boleh dibocorkan); 409 conflict/stale version; 413 file terlalu besar; 415 unsupported media; 422 Excel/row gagal validasi; 429 rate limited; 500 unexpected.
- Pagination tabel: `page` (1-based), `limit` (maksimum dapat dikonfigurasi), `total`, `total_pages`. Sort hanya field yang di-whitelist. Filter ke SQL parameterized Sequelize, tidak menerima raw SQL atau kolom arbitrer.
- PATCH edit mengirim `expected_version`, untuk optimistic locking. Gagal dengan 409 `VERSION_CONFLICT` jika record sudah berubah.
- Jumlah uang dikirim sebagai **string desimal** agar tidak kehilangan presisi: `"25000.00"`.
- File upload: `multipart/form-data`. Validasi MIME, extension, file signature, ZIP safety, batas ukuran/jumlah sheet/baris, dan sanitasi formula berbahaya saat export. Limit dapat dikonfigurasi; belum menjadi angka bisnis final.
- URL scope berbeda dari filter: filter dari UI boleh disesuaikan, tetapi backend selalu mengiris query dengan scope share link.

## 5. Endpoint contract per fitur

### 5.1 Authentication & sesi

| Method | Endpoint | Permission | Tujuan |
|---|---|---|---|
| POST | `/auth/login` | Publik + rate limit | Login akun pengelola, set session cookie |
| POST | `/access/redeem` | Publik + rate limit | Tukar share secret jadi session cookie |
| GET | `/auth/me` | Sesi valid | Identitas jalur, effective permissions, scope |
| POST | `/auth/refresh` | Refresh credential valid | Rotasi sesi/refresh |
| POST | `/auth/logout` | Sesi valid | Revoke sesi dan clear cookie |
| GET | `/permissions` | Akun login + izin pengelolaan | Daftar kode permission yang bisa dikonfigurasi |
| GET | `/users` | `users.permissions.manage` | Daftar akun pengelola |
| GET | `/users/:id/permissions` | `users.permissions.manage` | Hak akun |
| PUT | `/users/:id/permissions` | `users.permissions.manage` | Ganti daftar permission user secara atomik |

Contoh POST `/auth/login`: `{ "username": "admin", "password": "..." }`. Jangan kirim nilai cookie/token rahasia lagi dalam response JSON atau URL setelah sesi terbentuk.

### 5.2 Reports & transaksi

| Method | Endpoint | Permission | Tujuan |
|---|---|---|---|
| GET | `/reports` | `explorer.view` | Tahun/bulan tersedia sesuai scope |
| GET | `/reports/:id` | `explorer.view` | Metadata dan status laporan |
| GET | `/transactions` | `explorer.view` | Tabel dengan filter, sort, pagination; default exclude deleted |
| GET | `/transactions/:id` | `explorer.view` | Detail transaksi dalam scope |
| GET | `/transactions/:id/revisions` | `audit.view` | Riwayat versi/edit |
| POST | `/transactions` | `transactions.create` | Input manual (tidak prioritas UI v1) |
| PATCH | `/transactions/:id` | `transactions.edit` | Edit web + revision baru |
| DELETE | `/transactions/:id` | `transactions.delete` | Soft delete dengan alasan, bukan hard delete |
| POST | `/transactions/:id/restore` | `transactions.restore` | Pulihkan transaksi |
| GET | `/trash/transactions` | `transactions.restore` atau `audit.view` | Daftar transaksi soft-deleted |

Contoh filter `/transactions?report_id=...&period=II&department_id=...&q=ATK&sort_by=transaction_date&sort_order=desc&page=1&limit=50`.

PATCH payload:

```json
{
  "expected_version": 2,
  "changes": {"description": "Pembelian ATK", "credit": "55000.00"},
  "reason": "Koreksi bukti transaksi"
}
```

Backend wajib memvalidasi tanggal/periode, debit-credit, referensi master, opening balance, version, permission dan report scope; update current transaction serta append `transaction_revisions` **dalam satu DB transaction**.

### 5.3 Explorer (Data, Grafik, Pivot)

| Method | Endpoint | Permission | Tujuan |
|---|---|---|---|
| GET | `/explorer/summary` | `explorer.view` | Debet/kredit operasional, jumlah transaksi, kualitas data |
| POST | `/explorer/aggregate` | `explorer.view` | Grouped sums/counts untuk grafik/pivot yang terkontrol |
| GET | `/explorer/filter-options` | `explorer.view` | Opsi filter dalam scope (akun, departemen, periode, dll.) |

Contoh POST `/explorer/aggregate`:

```json
{
  "filters": {"report_id": "uuid", "periods": ["I", "II"], "include_deleted": false},
  "group_by": ["department_id", "period"],
  "metrics": ["credit_sum", "debit_sum", "transaction_count"],
  "sort": [{"field": "credit_sum", "direction": "desc"}],
  "limit": 100
}
```

`group_by` dan `metrics` harus berdasarkan whitelist (bukan SQL mentah). Untuk laporan parsial, API tidak boleh mengiklankan nilai saldo akhir database sebagai angka rekonsiliasi yang pasti. `opening_balance` dipisahkan dari total debet operasional.

### 5.4 Import Resmi (staged review)

Untuk v1, **deteksi sheet/header awal dilakukan di browser** agar mudah mapping manual. Namun backend tetap menerima **file asli** dan mem-parsing ulang saat `prepare` sebelum memberi klasifikasi resmi. Tidak perlu endpoint server upload awal yang menyimpan file mentah permanen. Ini membedakan dengan Sandbox yang seluruhnya lokal.

| Method | Endpoint | Permission | Tujuan |
|---|---|---|---|
| POST | `/imports/prepare` | `imports.create` | Upload file + mapping + report; parse ulang, validasi, buat batch review dan rows staging |
| GET | `/imports/:id` | `imports.history.view` atau pemilik draft | Status, summary, konflik, progres |
| GET | `/imports/:id/rows` | `imports.history.view` atau pemilik draft | Daftar row dan klasifikasi dengan pagination/filter |
| PUT | `/imports/:id/review` | `imports.create` + pemilik draft | Simpan keputusan row, resolusi master, dan alasan pengecualian |
| POST | `/imports/:id/revalidate` | `imports.create` + pemilik draft | Ulang matching terhadap state DB terkini; naikkan `review_version` |
| POST | `/imports/:id/commit` | `imports.create` + izin aksi tambahan | Terapkan row + master + revisi + status secara atomik |
| POST | `/imports/:id/cancel` | `imports.create` + pemilik draft | Batalkan draft yang belum commit |
| GET | `/imports` | `imports.history.view` | Riwayat batch (color, source, count, status) |
| GET | `/imports/:id/rollback-preview` | `imports.rollback` | Cek safe/blocked/not applicable |
| POST | `/imports/:id/rollback` | `imports.rollback` | Jalankan kompensasi aman dengan keputusan yang disetujui |

**`POST /imports/prepare`** (`multipart/form-data`) memuat:

```text
file: KOP-April-2026.xlsx
report_year: 2026
report_month: 4
sheet_name: KOP
header_row: 4
column_mapping: {"transaction_date":"A","pic_name":"B","department_name":"C","account_code":"D","account_name":"E","description":"F","reference_no":"G","debit":"H","credit":"I","reported_balance":"J","period":"K","depo_cabang":"L"}
```

Respons ringkas:

```json
{
  "success": true,
  "message": "Hasil import siap diperiksa",
  "data": {
    "batch_id": "uuid",
    "status": "review",
    "review_version": 1,
    "report": {"year": 2026, "month": 4},
    "counts": {"rows": 291, "new": 100, "exact_duplicate": 180, "historical_match": 3, "period_candidate": 2, "amount_candidate": 1, "ambiguous": 5},
    "reconciliation": {"status": "unverifiable", "reason": "Cakupan rekap tidak dapat dibandingkan secara pasti"},
    "master_conflicts_count": 2
  }
}
```

**`PUT /imports/:id/review`** menerima `expected_review_version` serta daftar keputusan dan master resolution. `import_rows.decision` tidak boleh `pending` saat commit untuk baris valid yang memerlukan keputusan.

```json
{
  "expected_review_version": 1,
  "rows": [
    {"import_row_id": "uuid-a", "decision": "skip"},
    {"import_row_id": "uuid-b", "decision": "insert_as_new"},
    {"import_row_id": "uuid-c", "decision": "overwrite", "target_transaction_id": "uuid-old", "expected_transaction_version": 2}
  ],
  "master_resolutions": [
    {"kind": "account_name", "account_code": "6100-5001", "action": "use_database"}
  ],
  "validation_override": null
}
```

Untuk `action: "update_master"` atau create master belum dikenal, perlu `masters.manage`; jika tidak ada izin, opsi tersebut tidak tersedia dan server menolak 403. `use_database` adalah default akun bernama berbeda tetapi berkode sama. Nilai mentah Excel tidak dimodifikasi. Jika rekap `mismatch`, override membutuhkan permission khusus (jika diaktifkan) dan alasan.

**`POST /imports/:id/commit`**:

```json
{"expected_review_version": 2, "idempotency_key": "uuid-per-click", "confirm": true}
```

- Untuk semua row `insert`/`insert_as_new`, izin `imports.create` cukup.
- Jika ada row `overwrite`, periksa `transactions.overwrite`. Jika ada mutasi master, periksa `masters.manage`.
- Saat commit, lock batch dan row/transaksi terkait (`SELECT ... FOR UPDATE` sesuai kebutuhan), cek review/version/scope/permission/rekap lagi. Commit sekali; request ulang terhadap batch `committed` mengembalikan result lama, tidak melakukan insert kedua.
- Satu transaksi Sequelize (`sequelize.transaction(...)`) harus membungkus mutasi dan audit; kegagalan menghasilkan rollback SQL.
- `import_rows` menyimpan semua row kandidat termasuk duplikat/skip. Footer rekap dan coretan bukan transaksi; simpan hasil rekonsiliasi pada batch.
- Bila mapping awal salah setelah prepare, kembali ke browser dan prepare ulang dengan file yang masih ada di memory; draft lama ditandai `cancelled`. Hindari kompleksitas penyimpanan blob file permanen untuk v1.

### 5.5 Safe Rollback

GET `/imports/:id/rollback-preview`:

```json
{
  "success": true,
  "data": {
    "batch_id": "uuid",
    "rollback_revision": 4,
    "safe_count": 98,
    "blocked_count": 7,
    "not_applicable_count": 20,
    "items": [{"entity_type": "transaction", "id": "uuid", "state": "blocked", "reason": "Versi transaksi berubah setelah import"}]
  }
}
```

POST `/imports/:id/rollback`:

```json
{
  "expected_rollback_revision": 4,
  "mode": "safe_only",
  "reason": "Salah mapping bulan",
  "confirm": true
}
```

- Tidak boleh otomatis membatalkan perubahan yang sudah diikuti edit/import lain. `safe_only` melakukan kompensasi yang aman dan menandai `partially_rolled_back` jika masih ada blocked.
- Jika kebutuhan manual konflik kemudian diminta, jalankan preview baru dan resolusi item satu per satu dalam kontrak tambahan; jangan otomatis force reset versi yang sudah berubah.
- Semua efek rollback dan riwayat tetap ada. Rollback yang sudah selesai tidak boleh dieksekusi dua kali.

### 5.6 Master data & audit

| Method | Endpoint | Permission | Tujuan |
|---|---|---|---|
| GET | `/masters/departments` | `explorer.view` | Lookup/filter master |
| POST | `/masters/departments` | `masters.manage` | Tambah departemen |
| PATCH | `/masters/departments/:id` | `masters.manage` | Edit dan deactivate/restore |
| GET | `/masters/accounts` | `explorer.view` | Lookup akun |
| POST | `/masters/accounts` | `masters.manage` | Tambah akun |
| PATCH | `/masters/accounts/:id` | `masters.manage` | Edit dan deactivate/restore |
| GET | `/masters/pic-mappings` | `explorer.view` | Lookup kombinasi PIC + departemen |
| POST | `/masters/pic-mappings` | `masters.manage` | Tambah pasangan |
| PATCH | `/masters/pic-mappings/:id` | `masters.manage` | Edit dan deactivate/restore |
| GET | `/masters/revisions` | `audit.view` | Riwayat audit master dengan filter |

Setiap PATCH menyertakan `expected_version`; perubahan master menghasilkan `master_revisions`. Master nonaktif tetap tersambung dengan transaksi historis; reactivation lebih diutamakan dibanding membuat duplikat.

### 5.7 Saved Views & Share Links

| Method | Endpoint | Permission | Tujuan |
|---|---|---|---|
| GET | `/saved-views` | `views.manage` | Daftar view milik Admin |
| POST | `/saved-views` | `views.manage` | Buat saved view |
| GET | `/saved-views/:id` | `views.manage` atau linked share | Konfigurasi default view yang dapat diakses |
| PATCH | `/saved-views/:id` | `views.manage` | Edit pengaturan default view + version |
| DELETE | `/saved-views/:id` | `views.manage` | Soft archive view, periksa share dependency |
| GET | `/share-links` | `shares.manage` | Daftar link dan status |
| POST | `/share-links` | `shares.manage` | Buat link ke saved view atau explorer umum |
| PATCH | `/share-links/:id` | `shares.manage` | Ubah label/permission/scope/expiry yang sah; audit |
| POST | `/share-links/:id/revoke` | `shares.manage` | Revoke link dan seluruh sesi terkait |
| POST | `/share-links/:id/rotate` | `shares.manage` | Ganti secret, invalidasi link lama dan sesinya |
| GET | `/share-links/:id/usage` | `shares.manage` | Waktu akses dan import batch asal link |
| GET | `/access-audit-logs` | `shares.manage` atau `users.permissions.manage` | Riwayat perubahan akses (filter target/waktu/event; scope sesuai permission) |

POST `/saved-views`:

```json
{
  "name": "April 2026 - Sales",
  "description": "Laporan realisasi Sales",
  "view_config": {
    "version": 1,
    "filters": {"report_id": "uuid-April", "department_ids": ["uuid-sales"], "periods": ["II"]},
    "sort": {"field": "transaction_date", "direction": "desc"},
    "columns": ["transaction_date", "pic_name", "description", "credit", "reported_balance"],
    "mode": "table"
  }
}
```

POST `/share-links`:

```json
{
  "recipient_label": "Direksi B",
  "saved_view_id": "uuid-view",
  "scope": {"type": "report", "report_id": "uuid-April"},
  "permission_codes": ["explorer.view", "explorer.sandbox", "explorer.export"],
  "expires_at": null
}
```

Response hanya saat create/rotate boleh menunjukkan secret/URL sekali; DB menyimpan hash saja. Hak mutate → `expires_at` wajib dan tidak boleh menerbitkan link perpetual. Permission link tidak boleh melebihi grant yang diizinkan oleh Admin/aturan sistem. Jika Saved View berubah, scope link tetap dibatasi. Jika link scope April tetapi view default berisi Mei, tampilkan empty/incompatible view dan minta koreksi konfigurasi, bukan diam-diam tampilkan Mei.

### 5.8 Audit akses yang tidak dapat dimodifikasi via API

Perubahan share link (`POST`, `PATCH`, `revoke`, `rotate`) dan perubahan hak akun (`PUT /users/:id/permissions`) harus mengisi `access_audit_logs` secara **atomik** dalam DB transaction yang sama. Jangan memasukkan `token_hash`, raw token, password, atau session credential ke JSON audit.

Contoh respons `GET /access-audit-logs?share_link_id=uuid&page=1&limit=20`:

```json
{
  "success": true,
  "data": [{
    "id": "uuid",
    "event_type": "share.permissions_updated",
    "share_link_id": "uuid",
    "actor_label_snapshot": "Admin",
    "before_data": {"permission_codes": ["explorer.view"]},
    "after_data": {"permission_codes": ["explorer.view", "imports.create"]},
    "created_at": "2026-10-14T07:00:00.000Z"
  }],
  "meta": {"page": 1, "limit": 20, "total": 1}
}
```

`created_by_user_id` pada `share_links` tetap menunjuk pembuat awal meskipun link dibagikan kembali. Jika token diredeem, identitas yang dicatat adalah **jalur share link**, bukan verifikasi manusia pemakai.

### 5.9 Export

| Method | Endpoint | Permission | Tujuan |
|---|---|---|---|
| GET | `/exports/transactions.xlsx` | `explorer.export` | Excel data scope/filter, dilengkapi `kop_transaction_id` dan `kop_version` |
| GET | `/exports/template.xlsx` | `explorer.export` | Template import bersih, master referensi bila diizinkan |

Ekspor data tersimpan menerapkan `scope` backend dan filter whitelist yang sama dengan Explorer; jangan mengambil data dari client sebagai sumber kebenaran. Berikan batas ukuran ekspor dan streaming/buffer yang aman. Escape konten formula injection pada XLSX/CSV agar keterangan yang diawali karakter formula tidak dieksekusi Excel.

Temporary Explorer: export lokal sesuai permission `explorer.export` bila tersedia; tanpa izin tidak menampilkan tombol export. Tidak menggunakan endpoint `/imports/*`.

## 6. Kontrak data transaksi yang dibagikan frontend-backend

```json
{
  "id": "uuid",
  "report": {"id": "uuid", "year": 2026, "month": 4},
  "transaction_date": "2026-04-10",
  "period": "I",
  "record_type": "transaction",
  "pic_name": "Yudi",
  "department": {"id": "uuid", "name": "Sales"},
  "account": {"id": "uuid", "code": "6100-5008", "name": "ATK"},
  "description": "Print dokumen",
  "reference_no": "GWBKK_GW2604001",
  "depo_cabang": "Bandung",
  "debit": "0.00",
  "credit": "25000.00",
  "reported_balance": "24231000.00",
  "version": 2,
  "origin_import_batch": {"id": "uuid", "label": "Import #001", "color": "#4472C4"},
  "is_deleted": false,
  "updated_at": "2026-04-12T08:35:00.000Z"
}
```

Fingerprint/hash dan raw Excel data **tidak otomatis** dipaparkan dalam tabel publik Explorer. Informasi audit detail memerlukan `audit.view` atau import-history permission yang tepat.

## 7. Urutan import resmi dan data consistency

```mermaid
flowchart TD
  A[Upload dan mapping di browser] --> B[Prepare import resmi di backend]
  B --> C[Parse validasi rekap dan master]
  C --> D[Exact dan historical SHA matching]
  D --> E[Review row dan resolusi konflik]
  E --> F{Siap commit?}
  F -->|Tidak| E
  F -->|Ya| G[Lock dan revalidate version scope permissions]
  G --> H{Masih valid?}
  H -->|Tidak| I[409 stale review - revalidate]
  H -->|Ya| J[MySQL transaction: master, row, trx, revision, batch]
  J --> K[Committed]
```

Detail normalisasi dan prioritas matching mengikuti ERD v1: `kop_transaction_id`+versi lebih dahulu (jika terverifikasi), exact current, historical, candidate difference period/amount, ambiguous, new. Tanggal berubah tanpa ID stabil default baru. Deteksi batch internal selain database wajib. Keputusan otomatis hanya *suggestion*; tidak ada overwrite diam-diam.

Perbedaan khas:
- **Import** adalah proses mutasi ke database dan membutuhkan permission.
- **Sandbox/Preview** adalah eksplorasi data lokal, memakai model view yang sama tetapi tidak membuat batch.
- **Live Saved View** menyimpan filter/sort/tab/kolom, bukan snapshot data.
- **Restriksi** adalah kebijakan backend (`scope_type`), berbeda dari default filter saved view.

## 8. Sinkronisasi skema ERD v1.1 (17 tabel)

Perubahan berikut **sudah dicantumkan** dalam `KOP_EXPLORER_ERD_DATABASE_V1_1.md` dan menjadi acuan migration:

1. `import_batches.review_version INT UNSIGNED NOT NULL DEFAULT 1`, `review_config JSON NULL`, `reviewed_at DATETIME(3) NULL`, `rollback_revision INT UNSIGNED NOT NULL DEFAULT 0`.
2. Permission `imports.validation.override` disertakan dalam seed. Default rekap `mismatch` **blokir commit**, pengecualian hanya dengan permission + alasan tersimpan di `review_config`; bukan diberikan ke share import biasa kecuali Admin secara eksplisit dan kebijakan mengizinkan.
3. **Tabel baru `access_audit_logs`** bersifat append-only, berisi metadata aman dan snapshot perubahan permission, scope, expiry, revoke, rotate, grant user; tidak menyimpan plaintext token/hash token/password. Mutasi hak akses & insert audit dilakukan di transaksi DB yang sama.
4. `reports` boleh dibuat saat commit import, bukan draft/preview, agar tidak membuat laporan kosong akibat draft batal.
5. Default retensi draft belum committed = 7 hari via `IMPORT_DRAFT_RETENTION_DAYS`; setelah kedaluwarsa, `raw_data` staging diganti marker JSON redaksi, dan hasil review tak boleh dikomit. Audit final/committed tidak terkena cleanup otomatis.
6. `access_sessions` hanya membuktikan jalur credential; `recipient_label` bukan verifikasi identitas manusia. Permissions/scope selalu dicek ulang terhadap record terbaru (tak di-cache tanpa invalidasi).
7. **Tidak ada hard delete untuk transaksi/master/audit melalui aplikasi.** Cleanup staging draft sensitif adalah kebijakan retensi terpisah, bukan fitur hapus data bisnis.
8. Untuk saldo awal aktif satu per report, lock `reports` saat commit/edit/restore (atau generated-column UNIQUE) agar tidak tercipta dua opening balance aktif dalam race condition.

> Semua pilihan di atas adalah **default implementasi v1.1**. Batas retensi dan kebijakan pengecualian mismatch perlu divalidasi terhadap kebijakan data perusahaan sebelum production; tidak menghalangi pembuatan scaffold, migration, dan pengujian dummy.

## 9. Testing kontrak (minimum sebelum production)

| Kasus | Expected |
|---|---|
| Login salah / brute force | 401/429, no session |
| Link dicabut sementara sesi aktif | Request berikutnya ditolak |
| Link read-only perpetual mencoba import | 403 |
| Link izin import saja mencoba overwrite | 403, tidak ada perubahan |
| Link report April meminta detail/exp Mei | 404/403, tidak bocor |
| Save View April berubah ke Mei di restricted link April | Tetap tidak dapat melihat Mei |
| Import I lalu I+II | Exact duplikat dilewati, baru masuk |
| Nama akun sama code tetapi nama berubah | Alert, default DB; raw Excel preserved |
| SHA sama dari dua transaksi sah | Dapat insert_as_new setelah keputusan |
| Periode berbeda, tanggal sama, atribut lain sama | `period_candidate` |
| Tanggal berbeda tanpa stable ID | Default new |
| Riwayat SHA lama cocok | `historical_match`, bukan auto overwrite |
| Concurrent edit setelah review | 409 stale/version conflict |
| Double-click commit | Hasil satu commit saja |
| Rekap mismatch vs kumulatif tak sebanding | Beda status `mismatch` vs `unverifiable` |
| Salah batch lalu rollback | Safe-only compensations, conflicting later revisions blocked |
| Sandbox Excel | Tidak ada write API/DB |
| Admin grant/revoke/rotate link | Baris `access_audit_logs` tercatat, tanpa secret; error audit membatalkan mutasi |
| Link permission berubah saat sesi aktif | Request berikutnya dievaluasi berdasarkan permission terbaru |
| Draft import lewat 7 hari | Tidak dapat commit, raw stage direduksi; batch audit tetap ada |
| Rekap mismatch | Default blokir, override butuh permission dan alasan |
| Soft delete dan restore | Revision baru, transaksi dipulihkan |
| Export | Stable IDs, version, scope dan sanitasi formula |

## 10. Rencana generate project (setelah kontrak disetujui)

**Tahap A — Foundation:** inisialisasi React/Vite dan Express, env, database config, migrations/seed, error/validation middleware, fitur auth/permissions dan 17 model.

**Tahap B — Read path:** reports + transactions GET, Explorer table, filter/search, summary, export dan data demo.

**Tahap C — Master & Import:** master CRUD, client-side Excel inspector, `prepare/review/commit`, matcher, reconciliation, audit & revisions.

**Tahap D — Change path:** edit/soft-delete/restore, Safe Rollback, riwayat import, coloring batch.

**Tahap E — Sharing:** Saved Views, share links, revoke/expiry, scope, viewer, temporary sandbox, chart/pivot dan final polish.

Setiap tahap menyertakan **uji backend** untuk izin, transaksi SQL, duplikat, stale-review, dan scope. Jangan menguji hanya dengan klik frontend. Jangan memasukkan file Excel perusahaan asli ke repository Git ataupun seed database.

### 11. Kebijakan operasional v1.1 dan persiapan implementasi

1. **Audit akses:** Diputuskan menggunakan `access_audit_logs`; total **17 tabel**. Bukan open question lagi.
2. **Validasi mismatch:** Default blokir; izin `imports.validation.override` dengan alasan wajib adalah jalur pengecualian. Audit disimpan pada batch review, dan tetap memerlukan seluruh validasi non-rekap yang aman.
3. **Retensi draft:** Default 7 hari untuk `processing/review/failed/cancelled`, konfigurasi environment. Setelah expiry review dinonaktifkan dan raw staging di-redact; retention committed tergantung kebijakan perusahaan.
4. **Tahapan generate:** mulai dari foundation + migration + seed permission/admin + auth, lalu read-path Explorer; implementasi import & keamanan berbagi setelah pondasi teruji. Jangan gunakan file perusahaan asli dalam repo/seed.

**Status:** siap untuk **generate scaffold project**, lalu implementasi bertahap dan tes sebelum dipakai untuk data produksi.
