# KOP Explorer — Rencana Generate Project v1.1

**Tanggal:** 14 Oktober 2026  
**Status:** Siap memulai scaffold; kode aplikasi belum dibuat.  
**Acuan teknis:** `KOP_EXPLORER_ERD_DATABASE_V1_1.md`, `KOP_EXPLORER_ERD_V1_1.mmd`, `KOP_EXPLORER_API_BACKEND_V1_1.md`, dan rules frontend SPID.

## Prinsip implementasi

- Mulai baru, bukan refactor legacy. Legacy hanya referensi alur dan rasa antarmuka.
- Backend modular monolith Express + Sequelize + MySQL + Zod; tanpa role, memakai permission dan share-session terpisah.
- Frontend React + Vite + Bootstrap, Zustand, React Query, Axios. Satu komponen React per file, CSS custom terpisah, logika JS jelas, helper fitur hanya jika perlu.
- **Tidak** membuat 17 folder service kosong pada awal proyek. Buat modul sewaktu dibutuhkan. Tidak menggunakan data perusahaan asli pada seeder/testing.
- Keputusan bisnis dijaga lewat automated tests. Jangan mengklaim import benar hanya karena file dapat diunggah.

## Urutan kerja

| Tahap | Fokus | Output nyata | Pemeriksaan wajib |
|---|---|---|---|
| 0 | Scaffold & environment | `client/` dan `server/`, eslint/config, `.env.example`, health check | Node berjalan, MySQL konek, tidak ada secret di git |
| 1 | Database foundation | 17 migrations, models, associations, seed permission, admin pertama lewat bootstrap aman | migrate up/down di database dummy, indeks/FK/CHECK teruji |
| 2 | Auth & access policy | login/sessions/cookie, permission middleware, scope, audit akses | revoke/permission change berlaku segera, CSRF/rate limit, pembatasan data |
| 3 | Explorer read-path | GET reports/transactions/summary, filters, search, detail, UI data table | pagination & filter server, exclude deleted, uang presisi |
| 4 | Master management | akun, departemen, PIC mapping, audit master | conflict name default DB; deactivate/restore tanpa putus relasi |
| 5 | Import engine | parser, mapping, reconcile, SHA matcher, prepare/review/commit | file kumulatif vs terpisah, duplicate-in-batch, idempotency, stale review, mismatch override |
| 6 | Transaksi & Safe Rollback | edit web, revisions, trash/restore, batch rollback | compensating action aman; blocked tidak ditimpa; tidak ada hard delete |
| 7 | Sharing & export | saved views Live, share token, audit, scope all/report, Excel export dengan stable ID | expiry/revoke, report restriction, token permissions, sanitasi export |
| 8 | Temporary Explorer & polish | parsing lokal via React memory, charts/pivot, coloring, responsive | tidak ada write API pada sandbox; UX mobile; final QA |

## Prioritas pekerjaan pertama saat user meminta generate

1. Buat struktur minimal `client/` dan `server/`, package scripts, `.gitignore`, env sample, health endpoint Express, React shell dengan style awal legacy tetapi konsisten.
2. Implementasi koneksi MySQL Sequelize serta migrations awal dalam urutan FK yang aman; buat 17 tabel tanpa seed data bisnis.
3. Seed katalog permissions + bootstrap **satu akun Admin awal** hanya menggunakan password lewat environment / CLI, tidak hardcode credential.
4. Tambah tes migration & unit minimal sebelum lanjut ke API transaksi.

## Default operasional v1.1 (konfirmasi aturan perusahaan sebelum produksi)

- Rekap `mismatch`: blokir commit; pengecualian hanya permission `imports.validation.override` dan alasan.
- Draft import belum committed: retensi 7 hari (`IMPORT_DRAFT_RETENTION_DAYS`); raw staging di-redact setelah expiry. Audit committed tidak ikut dibersihkan.
- Read-only share bisa `expires_at=NULL`, tetapi dapat revoke/rotate. Share dengan hak mutasi **wajib** expiry.
- Temporary Explorer murni React state/memory, tanpa penyimpanan database.
- Saldo asli Excel disimpan sebagai `reported_balance`; jangan hitung saldo akhir pasti dari import parsial.

## ENV minimal (nilai contoh, bukan secret nyata)

```dotenv
NODE_ENV=development
PORT=3000
DATABASE_HOST=127.0.0.1
DATABASE_PORT=3306
DATABASE_NAME=kop_explorer_dev
DATABASE_USER=kop_dev
DATABASE_PASSWORD=<set-locally>
CLIENT_ORIGIN=http://localhost:5173
SESSION_COOKIE_SECURE=false
IMPORT_DRAFT_RETENTION_DAYS=7
```

**Jangan commit password, token, atau file Excel perusahaan.** Untuk production gunakan HTTPS, cookie Secure, proteksi CSRF, dan kebijakan backup/database credential yang layak.

## Uji penerimaan teknis minimum sebelum menggunakan data perusahaan

- Import dua file overlap tidak menggandakan data otomatis; hash identik boleh dipertahankan terpisah ketika dua transaksi sah.
- Nilai dan rumus Excel terbaca benar termasuk sheet/header yang digeser dan baris rekap di footer.
- Approval konflik, perubahan master, dan riwayat semua tercatat dalam database transaction yang sama.
- Safe Rollback mempertahankan perubahan yang dilakukan setelah batch target.
- Pengguna tanpa permission tidak bisa bypass UI dengan memanggil API langsung.
- Share scoped ke April tidak bisa query atau export Mei.
- Grant/revoke/rotate link menciptakan `access_audit_logs` dan menolak secret tersimpan di JSON.
- Tidak ada formula injection pada ekspor, dan tidak ada nilai uang dihitung lewat floating point.

## Artefak hasil tahap desain

- Database lengkap 17 tabel: `KOP_EXPLORER_ERD_DATABASE_V1_1.md`
- Diagram Mermaid: `KOP_EXPLORER_ERD_V1_1.mmd`
- API Contract & Backend: `KOP_EXPLORER_API_BACKEND_V1_1.md`
- Checklist implementasi: dokumen ini.
