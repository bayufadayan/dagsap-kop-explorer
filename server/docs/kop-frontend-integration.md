# Panduan Integrasi Frontend dan Pengujian Postman KOP

Dokumen ini menjelaskan alur yang dipakai frontend mulai dari user memilih file Excel sampai data
masuk ke tabel final. Base URL lokal yang digunakan pada contoh:

```text
http://localhost:3000
```

Endpoint KOP saat ini publik dan tidak memerlukan header Authorization.

## Gambaran alur

```text
Pilih dan upload Excel
        |
        v
Backend memeriksa file dan struktur
        |
        +--> Struktur belum pasti --> user memilih sheet/header/mapping/batas
        |
        v
Validasi isi data
        |
        +--> Row invalid --> user memperbaiki/menghapus --> revalidate
        |
        v
Klasifikasi terhadap data lama
        |
        +--> Duplicate/revision/ambiguous --> user menentukan resolution
        |
        v
ready_to_commit --> preview/ringkasan --> commit --> data final
```

Frontend harus menyimpan `sessionId` dari response upload. Semua request lanjutan memakai ID
tersebut. Jangan menentukan langkah hanya berdasarkan urutan halaman; gunakan `status` dan
`nextAction` dari backend agar session dapat dilanjutkan dengan benar.

## Endpoint yang akan dipakai frontend

### Endpoint utama workflow import

| Method | Endpoint                                              | Kapan dipakai frontend                              |
| ------ | ----------------------------------------------------- | --------------------------------------------------- |
| POST   | `/api/kop-imports/upload`                             | Saat user memilih dan mengunggah file               |
| GET    | `/api/kop-imports/:sessionId`                         | Resume halaman atau memeriksa status session        |
| PATCH  | `/api/kop-imports/:sessionId/structure`               | Hanya jika struktur tidak dapat ditentukan otomatis |
| POST   | `/api/kop-imports/:sessionId/validate-data`           | Setelah status `structure_validated`                |
| GET    | `/api/kop-imports/:sessionId/preview?page=1&limit=20` | Menampilkan row, error, klasifikasi, dan resolution |
| PATCH  | `/api/kop-imports/:sessionId/rows/:rowId`             | Memperbaiki nilai row invalid                       |
| DELETE | `/api/kop-imports/:sessionId/rows/:rowId`             | Mengeluarkan row dari proses import                 |
| POST   | `/api/kop-imports/:sessionId/revalidate`              | Setelah koreksi atau penghapusan row                |
| PATCH  | `/api/kop-imports/:sessionId/rows/:rowId/resolution`  | Menyimpan keputusan duplicate/revision/ambiguous    |
| POST   | `/api/kop-imports/:sessionId/commit`                  | Saat semua row sudah siap                           |
| DELETE | `/api/kop-imports/:sessionId`                         | User membatalkan import                             |

### Endpoint halaman data final

| Method | Endpoint                           | Kegunaan                      |
| ------ | ---------------------------------- | ----------------------------- |
| GET    | `/api/kop-records?page=1&limit=20` | Tabel/list data KOP final     |
| GET    | `/api/kop-records/:id`             | Halaman detail data KOP final |

### Endpoint testing/admin

| Method | Endpoint                              | Kegunaan                                 |
| ------ | ------------------------------------- | ---------------------------------------- |
| DELETE | `/api/kop-records/reset?confirm=true` | Menghapus seluruh staging dan data final |

Endpoint reset tidak perlu dipasang pada UI import reguler. Jika nanti aplikasi masuk production,
endpoint ini sebaiknya dibatasi ke environment development atau diberi autentikasi admin.

## Kontrak response umum

Response berhasil:

```json
{
  "success": true,
  "message": "...",
  "data": {}
}
```

Response gagal:

```json
{
  "success": false,
  "message": "...",
  "data": null
}
```

Frontend perlu menangani HTTP status berikut:

| HTTP | Arti untuk frontend                                                 |
| ---- | ------------------------------------------------------------------- |
| 200  | Request berhasil                                                    |
| 201  | Session upload berhasil dibuat                                      |
| 400  | File, payload, mapping, atau nilai row tidak valid                  |
| 404  | Session, row, atau record tidak ditemukan                           |
| 409  | Endpoint dipanggil pada status yang salah atau terjadi konflik      |
| 410  | Session sudah kedaluwarsa; user perlu upload ulang                  |
| 500  | Error server; tampilkan pesan umum dan sediakan tombol mencoba lagi |

## Routing UI berdasarkan status

| Status                   | `nextAction`             | Tampilan/tindakan frontend                        |
| ------------------------ | ------------------------ | ------------------------------------------------- |
| `needs_sheet_selection`  | `select_sheet`           | Dialog pilihan sheet                              |
| `needs_header_selection` | `select_header`          | Preview baris dan pilihan nomor header            |
| `needs_column_mapping`   | `map_columns`            | Form mapping canonical field ke index kolom       |
| `needs_table_boundary`   | `select_table_boundary`  | Pilihan nomor baris terakhir                      |
| `structure_validated`    | `validate_data`          | Panggil endpoint validasi data                    |
| `needs_row_correction`   | `correct_or_remove_rows` | Tabel error dengan aksi edit/hapus                |
| `needs_resolution`       | `resolve_rows`           | Tabel kandidat dan pilihan resolution             |
| `ready_to_commit`        | `commit`                 | Preview final dan tombol Commit                   |
| `committed`              | `null`                   | Halaman sukses                                    |
| `committed_with_skips`   | `null`                   | Halaman sukses dengan informasi row yang dilewati |
| `cancelled`              | `null`                   | Session selesai/dibatalkan                        |
| `failed`                 | `null`                   | Session gagal                                     |
| `expired`                | `null`                   | Informasikan bahwa file harus di-upload ulang     |

Contoh logika frontend:

```js
switch (response.data.status) {
  case 'needs_sheet_selection':
  case 'needs_header_selection':
  case 'needs_column_mapping':
  case 'needs_table_boundary':
    showStructureStep(response.data);
    break;
  case 'structure_validated':
    await validateImportData(response.data.sessionId);
    break;
  case 'needs_row_correction':
    showCorrectionTable(response.data.sessionId);
    break;
  case 'needs_resolution':
    showResolutionTable(response.data.sessionId);
    break;
  case 'ready_to_commit':
    showCommitConfirmation(response.data.sessionId);
    break;
  case 'committed':
  case 'committed_with_skips':
    showImportResult(response.data.summary);
    break;
}
```

## Alur lengkap dari import pertama

### 1. Upload file Excel

```http
POST /api/kop-imports/upload
Content-Type: multipart/form-data
```

Body Postman atau browser `FormData`:

```text
file: <file .xlsx atau .xls>
```

Contoh browser:

```js
const formData = new FormData();
formData.append('file', selectedFile);

const response = await fetch(`${baseUrl}/api/kop-imports/upload`, {
  method: 'POST',
  body: formData,
});
```

Jangan mengisi header `Content-Type` secara manual ketika memakai `FormData`; browser akan
menambahkan multipart boundary yang benar.

Contoh response ketika struktur dapat ditentukan otomatis:

```json
{
  "success": true,
  "message": "Session import KOP berhasil dibuat",
  "data": {
    "sessionId": "5ca62d6f-794d-48eb-b274-6b695a5441f4",
    "status": "structure_validated",
    "nextAction": "validate_data",
    "summary": {
      "totalRows": 4
    },
    "selectedSheet": "KOP",
    "headerRowNumber": 1,
    "endRowNumber": 5,
    "columnMapping": {
      "tanggal": 0,
      "pic": 1,
      "departement": 2,
      "no_akun": 3,
      "nama_akun": 4,
      "keterangan": 5,
      "reference_no": 6,
      "debet": 7,
      "kredit": 8,
      "saldo": 9,
      "periode": 10
    }
  }
}
```

Simpan `data.sessionId` segera setelah upload berhasil.

### 2. Selesaikan struktur bila diminta

Tahap ini bersifat kondisional. Frontend dapat mengirim satu atau beberapa properti secara
bertahap ke endpoint yang sama:

```http
PATCH /api/kop-imports/:sessionId/structure
Content-Type: application/json
```

Memilih sheet:

```json
{
  "sheetName": "Data Agustus"
}
```

Memilih nomor header:

```json
{
  "headerRowNumber": 4
}
```

Mengirim mapping lengkap:

```json
{
  "columnMapping": {
    "tanggal": 0,
    "pic": 1,
    "departement": 2,
    "no_akun": 3,
    "nama_akun": 4,
    "keterangan": 5,
    "reference_no": 6,
    "debet": 7,
    "kredit": 8,
    "saldo": 9,
    "periode": 10
  }
}
```

Menentukan baris terakhir:

```json
{
  "endRowNumber": 250
}
```

Catatan index:

- `headerRowNumber` dan `endRowNumber` menggunakan nomor Excel **1-based**.
- Nilai pada `columnMapping` menggunakan index array **zero-based**.
- Semua canonical field wajib memiliki mapping, termasuk `reference_no`.

Ulangi endpoint ini berdasarkan `nextAction` sampai status menjadi `structure_validated`.

### 3. Jalankan validasi isi dan klasifikasi

```http
POST /api/kop-imports/:sessionId/validate-data
```

Request ini tidak memerlukan body. Hasilnya memiliki tiga kemungkinan utama:

```text
needs_row_correction -> ada row invalid
needs_resolution     -> semua valid, tetapi ada keputusan yang diperlukan
ready_to_commit      -> semua valid dan seluruh resolution sudah otomatis
```

### 4. Ambil preview row

```http
GET /api/kop-imports/:sessionId/preview?page=1&limit=20
```

`page` dimulai dari 1. `limit` default 20 dan maksimum 100.

Contoh row hasil preview:

```json
{
  "id": "e2755f0f-beb1-4ccb-a23f-c382cd913a60",
  "excelRowNumber": 3,
  "rawData": {
    "tanggal": "2026-02-05",
    "pic": "Budi",
    "departement": "Operasional"
  },
  "normalizedData": {
    "tanggal": "2026-02-05",
    "pic": "Budi",
    "departement": "Operasional",
    "debet": 125000,
    "kredit": 0,
    "saldo": 425000,
    "periode": "II"
  },
  "validationErrors": [],
  "classification": "revision_candidate",
  "matchedRecordIds": ["10000000-0000-4000-8000-000000000002"],
  "resolutionAction": null,
  "resolutionTargetId": null,
  "isRemoved": false
}
```

### 5A. Bila ada row invalid

Status session menjadi `needs_row_correction`. `validationErrors` berisi seluruh masalah pada row:

```json
[
  {
    "field": "tanggal",
    "code": "INVALID_DATE",
    "message": "Tanggal tidak valid"
  },
  {
    "field": "periode",
    "code": "INVALID_PERIOD",
    "message": "Periode hanya boleh I, II, III, atau IV"
  }
]
```

Frontend menyediakan dua aksi.

Memperbaiki row:

```http
PATCH /api/kop-imports/:sessionId/rows/:rowId
Content-Type: application/json
```

```json
{
  "tanggal": "2026-08-01",
  "debet": 100000,
  "kredit": 0,
  "saldo": 100000,
  "periode": "IV"
}
```

Body hanya boleh berisi canonical field KOP. Frontend tidak boleh mengirim `classification`,
fingerprint, `sessionId`, atau metadata internal.

Menghapus row dari proses:

```http
DELETE /api/kop-imports/:sessionId/rows/:rowId
```

Setelah semua koreksi/penghapusan selesai, jalankan:

```http
POST /api/kop-imports/:sessionId/revalidate
```

Jika masih invalid, tampilkan koreksi lagi. Jika sudah valid, backend melanjutkan klasifikasi.

### 5B. Bila ada row yang memerlukan resolution

Status session menjadi `needs_resolution`. Gunakan `classification`, `matchedRecordIds`, dan data
row dari preview untuk membuat pilihan user.

```http
PATCH /api/kop-imports/:sessionId/rows/:rowId/resolution
Content-Type: application/json
```

Pilihan berdasarkan klasifikasi:

| Classification        | Action yang valid                         | Saran label UI                              |
| --------------------- | ----------------------------------------- | ------------------------------------------- |
| `new`                 | Otomatis `create_new`                     | Data baru                                   |
| `duplicate`           | `replace`, `ignore`, `create_new`, `skip` | Timpa / Abaikan / Buat baru / Lewati        |
| `revision_candidate`  | `apply_revision`, `create_new`            | Terapkan revisi / Buat baru                 |
| `ambiguous_candidate` | `make_revision`, `create_new`, `skip`     | Revisi record terpilih / Buat baru / Lewati |

Duplicate—abaikan upload:

```json
{
  "action": "ignore"
}
```

Duplicate—timpa record lama:

```json
{
  "action": "replace",
  "targetId": "10000000-0000-4000-8000-000000000001"
}
```

Revision candidate—terapkan perubahan nominal:

```json
{
  "action": "apply_revision"
}
```

Ambiguous candidate—pilih satu record lama:

```json
{
  "action": "make_revision",
  "targetId": "10000000-0000-4000-8000-000000000003"
}
```

`targetId` wajib terdapat pada `matchedRecordIds`. Untuk `make_revision`, target selalu wajib.
Untuk `replace`, target wajib bila ada lebih dari satu exact match.

Setelah resolution terakhir disimpan, backend otomatis mengubah status menjadi
`ready_to_commit`.

### 6. Preview dan commit

Sebelum commit, frontend sebaiknya memanggil preview serta detail session sekali lagi untuk
menampilkan ringkasan final:

```http
GET /api/kop-imports/:sessionId
GET /api/kop-imports/:sessionId/preview?page=1&limit=20
```

Commit hanya boleh aktif ketika status `ready_to_commit`:

```http
POST /api/kop-imports/:sessionId/commit
```

Contoh response:

```json
{
  "success": true,
  "message": "Commit import KOP berhasil",
  "data": {
    "sessionId": "5ca62d6f-794d-48eb-b274-6b695a5441f4",
    "status": "committed",
    "nextAction": null,
    "idempotent": false,
    "summary": {
      "totalRows": 4,
      "validRows": 4,
      "invalidRows": 0,
      "newRows": 1,
      "duplicateRows": 1,
      "revisionCandidateRows": 1,
      "ambiguousCandidateRows": 1,
      "ignoredRows": 1,
      "skippedRows": 0,
      "insertedRows": 1,
      "updatedRows": 2
    }
  }
}
```

Jika request commit terkirim dua kali karena retry jaringan, backend tidak menggandakan data.
Response kedua memiliki `idempotent: true`.

### 7. Tampilkan data final

List paginated:

```http
GET /api/kop-records?page=1&limit=20
```

Detail:

```http
GET /api/kop-records/:id
```

### 8. Membatalkan import

Jika user menekan tombol Cancel sebelum commit:

```http
DELETE /api/kop-imports/:sessionId
```

Session berubah menjadi `cancelled` dan binary Excel dikosongkan. Session yang sudah committed
tidak dapat dibatalkan.

## Walkthrough Postman dari kondisi bersih

### Persiapan

Jalankan backend:

```bash
npm run db:migrate
npm run dev
```

Import collection:

```text
docs/postman/kop-explorer.postman_collection.json
```

Pastikan collection variable:

```text
baseUrl = http://localhost:3000
```

Jika fixture sebelumnya sudah pernah di-commit dan Anda ingin mengulang skenario lengkap:

1. Jalankan request **Reset Semua Data KOP**.
2. Isi kembali data pembanding dari terminal:

   ```bash
   npm run db:seed:all
   ```

3. Jangan jalankan reset lagi setelah seeder.

### Urutan request

1. **Upload Excel**
   - Body `form-data`.
   - Key `file`, type `File`.
   - Pilih `src/tests/fixtures/kop-valid.xlsx`.
   - Script collection otomatis menyimpan `sessionId`.
2. Jika upload belum menghasilkan `structure_validated`, jalankan **Update Structure** sesuai
   `nextAction`.
3. Jalankan **Validate Data**.
4. Jalankan **Preview Rows**.
5. Untuk setiap row yang memerlukan resolution:
   - Salin `row.id` ke collection variable `rowId`.
   - Bila action membutuhkan target, salin salah satu `matchedRecordIds` ke `targetId`.
   - Jalankan contoh request resolution yang sesuai.
6. Jalankan **Get Session** dan pastikan status `ready_to_commit`.
7. Jalankan **Commit**.
8. Jalankan **List KOP Records**.
9. Jalankan **Get KOP Record** untuk melihat detail salah satu record.

Fixture tersebut, bila dibandingkan dengan data seeder yang masih bersih, menghasilkan satu row
`new`, satu `duplicate`, satu `revision_candidate`, dan satu `ambiguous_candidate`.

## Resume session setelah refresh halaman

Frontend dapat menyimpan `sessionId` di route atau state persisten, misalnya:

```text
/kop/import/:sessionId
```

Ketika halaman dibuka ulang:

1. Panggil `GET /api/kop-imports/:sessionId`.
2. Baca `status` dan `nextAction`.
3. Tampilkan step yang sesuai dari tabel routing UI.
4. Jika step memerlukan row, panggil endpoint preview dengan pagination.

Jangan menyimpan isi binary Excel atau seluruh preview ke local storage. Simpan hanya identifier
dan state UI yang diperlukan.

## Reset data untuk testing

```http
DELETE /api/kop-records/reset?confirm=true
```

Nilai query harus tepat string `true`. Request berikut ditolak:

```text
DELETE /api/kop-records/reset
DELETE /api/kop-records/reset?confirm=false
```

Reset menghapus seluruh:

- data final `kop_records`;
- session `kop_import_sessions`;
- staging row `kop_import_rows`.

Contoh response:

```json
{
  "success": true,
  "message": "Seluruh data KOP berhasil dihapus",
  "data": {
    "deletedRecords": 5,
    "deletedImportSessions": 2,
    "deletedImportRows": 8
  }
}
```

## Catatan implementasi frontend

- Gunakan `excelRowNumber` ketika menampilkan nomor baris kepada user, bukan index array preview.
- Tampilkan seluruh `validationErrors`, bukan hanya error pertama.
- `reference_no` wajib ada sebagai kolom, tetapi nilainya boleh kosong.
- `no_akun` diperlakukan sebagai string. Minta user memformat cell Excel sebagai text agar nol di
  depan tidak hilang sebelum file diterima backend.
- Tombol Commit harus disabled sampai status `ready_to_commit`.
- Jangan menganggap request commit gagal hanya karena client timeout; ambil ulang session lalu
  retry commit. Endpoint bersifat idempotent.
- Bila menerima HTTP 409, ambil ulang detail session karena state pada browser mungkin tertinggal.
- Bila menerima HTTP 410, hapus state session lokal dan arahkan user ke upload baru.
