# API Import dan Pemeriksaan Data KOP

Panduan langkah demi langkah untuk implementasi frontend dan pengujian Postman tersedia di
[`docs/kop-frontend-integration.md`](./kop-frontend-integration.md).

Endpoint KOP bersifat publik. Tidak ada JWT, role, atau permission pada route
`/api/kop-imports` dan `/api/kop-records`.

## Menjalankan aplikasi

```bash
npm install
npm run db:migrate
npm run db:seed:all
npm run test:fixtures
npm run dev
```

Konfigurasi database dibaca dari `.env`. Seeder hanya menambah contoh `kop_records` untuk
duplicate, satu kandidat revisi, dan dua kandidat ambigu; seeder tidak membuat user.

Untuk pemeriksaan kode dan test:

```bash
npm test -- --runInBand
npm run lint
```

## Workflow pertama di Postman

Import collection `docs/postman/kop-explorer.postman_collection.json`, atur `baseUrl` (default
`http://localhost:3000`), lalu jalankan request berikut secara berurutan:

1. **Upload Excel**: pilih `src/tests/fixtures/kop-valid.xlsx` pada field form-data `file`.
   Test script otomatis menyimpan `sessionId`.
2. Bila response meminta pemilihan struktur, jalankan **Update Structure** dengan properti yang
   diminta. Semua nomor baris Excel memakai angka **1-based**, sedangkan index pada
   `columnMapping` memakai angka **zero-based**.
3. Jalankan **Preview Rows**. Script menyimpan `rowId` dan kandidat pertama sebagai `targetId`.
4. Jalankan **Validate Data**.
5. Periksa lagi **Preview Rows** dan berikan resolution pada seluruh row yang statusnya bukan
   `new`. Gunakan contoh duplicate, revision, atau ambiguous sesuai `classification` row.
6. Jalankan **Commit** dan kemudian **List KOP Records**.

Fixture `kop-valid.xlsx` sengaja berisi satu data baru, satu exact duplicate, satu revision
candidate, dan satu ambiguous candidate terhadap data seeder.

## Endpoint

| Method | Path                                                  | Kegunaan                            |
| ------ | ----------------------------------------------------- | ----------------------------------- |
| POST   | `/api/kop-imports/upload`                             | Upload dan analisis struktur awal   |
| GET    | `/api/kop-imports/:sessionId`                         | Detail session tanpa binary file    |
| PATCH  | `/api/kop-imports/:sessionId/structure`               | Pilih sheet/header/mapping/batas    |
| GET    | `/api/kop-imports/:sessionId/preview?page=1&limit=20` | Preview row paginated               |
| POST   | `/api/kop-imports/:sessionId/validate-data`           | Normalisasi, validasi, klasifikasi  |
| PATCH  | `/api/kop-imports/:sessionId/rows/:rowId`             | Koreksi canonical field             |
| DELETE | `/api/kop-imports/:sessionId/rows/:rowId`             | Hapus row dari proses               |
| POST   | `/api/kop-imports/:sessionId/revalidate`              | Validasi ulang setelah perubahan    |
| PATCH  | `/api/kop-imports/:sessionId/rows/:rowId/resolution`  | Simpan keputusan row                |
| POST   | `/api/kop-imports/:sessionId/commit`                  | Commit transactional dan idempotent |
| DELETE | `/api/kop-imports/:sessionId`                         | Batalkan session                    |
| GET    | `/api/kop-records?page=1&limit=20`                    | Data final paginated                |
| DELETE | `/api/kop-records/reset?confirm=true`                 | Reset seluruh data fitur KOP        |
| GET    | `/api/kop-records/:id`                                | Detail data final                   |

Upload memakai `multipart/form-data` dengan field bernama `file`. Ukuran maksimum 5 MB. Format
yang diterima hanya `.xlsx` dan `.xls`; extension, MIME, magic bytes, serta hasil parsing SheetJS
diperiksa bersama-sama. File disimpan sementara sebagai `MEDIUMBLOB`, kedaluwarsa setelah tujuh
hari, tidak pernah dikembalikan oleh API, dan dikosongkan setelah commit atau pembatalan.

Endpoint reset menghapus seluruh `kop_import_rows`, `kop_import_sessions`, dan `kop_records`
dalam satu transaction. Query parameter harus tepat `confirm=true`; parameter yang hilang,
`confirm=false`, atau nilai lain ditolak dengan HTTP 400. Setelah reset, jalankan
`npm run db:seed:all` hanya jika ingin mengisi ulang data contoh. Karena endpoint KOP saat ini
publik, endpoint reset juga belum memiliki proteksi autentikasi.

## Status session

| Status                   | Arti / next action                        |
| ------------------------ | ----------------------------------------- |
| `needs_sheet_selection`  | Pilih `sheetName`                         |
| `needs_header_selection` | Pilih `headerRowNumber`                   |
| `needs_column_mapping`   | Kirim semua index `columnMapping`         |
| `needs_table_boundary`   | Tentukan `endRowNumber`                   |
| `structure_validated`    | Panggil `validate-data`                   |
| `needs_row_correction`   | Koreksi/hapus row, lalu `revalidate`      |
| `needs_resolution`       | Tentukan resolution semua kandidat        |
| `ready_to_commit`        | Session dapat di-commit                   |
| `committed`              | Commit selesai tanpa skip                 |
| `committed_with_skips`   | Commit selesai dan ada row di-skip        |
| `cancelled`              | Session dibatalkan                        |
| `failed`                 | Session gagal dan tidak dapat dilanjutkan |
| `expired`                | Session melewati `expires_at` (HTTP 410)  |

## Contoh payload

Pemilihan struktur dapat dikirim bertahap. Seluruh canonical header tetap wajib, termasuk
`reference_no` walaupun nilai row-nya boleh kosong.

```json
{
  "sheetName": "KOP",
  "headerRowNumber": 4,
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
  },
  "endRowNumber": 250
}
```

Koreksi row hanya menerima canonical field. Field internal seperti `classification`,
`exact_key`, dan `session_id` ditolak oleh schema strict.

```json
{
  "tanggal": "2026-08-01",
  "no_akun": "001001",
  "debet": "1.250.000",
  "kredit": 0,
  "periode": "IV"
}
```

Contoh resolution:

```json
{ "action": "replace", "targetId": "uuid-kandidat" }
```

- `duplicate`: `replace`, `ignore`, `create_new`, `skip`.
- `revision_candidate`: `apply_revision`, `create_new`.
- `ambiguous_candidate`: `make_revision`, `create_new`, `skip`.
- `targetId` wajib untuk `make_revision` dan untuk `replace` bila exact match lebih dari satu.
  Nilainya harus terdapat dalam `matchedRecordIds`.

## Format respons dan error

```json
{
  "success": true,
  "message": "Pemeriksaan data KOP selesai",
  "data": {
    "sessionId": "uuid",
    "status": "needs_resolution",
    "nextAction": "resolve_rows",
    "summary": {}
  }
}
```

Error validasi row disimpan dan ditampilkan dalam bentuk:

```json
{
  "field": "tanggal",
  "code": "INVALID_DATE",
  "message": "Tanggal tidak valid"
}
```

Error API tetap memakai envelope yang sama dengan `success: false`. HTTP 400 dipakai untuk input
invalid, 404 untuk resource tidak ditemukan, 409 untuk state/conflict, 410 untuk session expired,
dan 500 untuk error internal. Stack trace tidak dikirim ke client.

## Exact Key dan Revision Key

Canonical object dibuat dengan urutan field eksplisit lalu di-`JSON.stringify` dan di-hash SHA-256.
Nominal selalu dikanonisasi ke dua digit desimal. Hasilnya 64 karakter hexadecimal.

- Exact key: `tanggal`, `pic`, `departement`, `no_akun`, `nama_akun`, `keterangan`,
  `reference_no`, `debet`, `kredit`, `saldo`, `periode`.
- Revision key: urutan yang sama tanpa `debet`, `kredit`, dan `saldo`.
- Nama file hanya metadata dan tidak termasuk fingerprint.

Tanggal string yang diterima adalah `YYYY-MM-DD` atau bentuk day-first eksplisit `DD/MM/YYYY` dan
`DD-MM-YYYY`. Excel serial dan objek Date juga didukung. Agar nol di depan pada `no_akun` tidak
hilang sebelum dibaca oleh SheetJS, format cell Excel tersebut sebagai text.
