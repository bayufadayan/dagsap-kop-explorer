# KOP Explorer — Foundation scope report

Status: kode Foundation dibuat dari dokumen v1.1; business-domain service belum diimplementasikan.

## Terimplementasi
- 17 model Sequelize dan 17 migration ESM urut FK dengan CHECK dan generated UNIQUE active opening report.
- `SequelizeMeta` bookkeeping untuk menjalankan migration yang belum dipasang.
- Seed permission granular, bootstrap Admin awal melalui password environment, access audit bootstrap.
- Auth cookie access + refresh (hash token DB), refresh berputar, permission real-time, share link revoke/expiry check, session revoke.
- Pengelolaan izin user (hanya akun pemegang `users.permissions.manage`), audit sebelum/sesudah dalam transaction.
- Endpoint untuk redeem secret share yang **sudah ada** di DB; pembuatan/rotasi/revoke link adalah pekerjaan tahap sharing.
- CSRF double-submit + Origin, HTTPS secure-cookie validation production, rate limit login/redeem.
- React login + empty-state Explorer; tools yang belum tersedia ditandai disabled.

## Belum terimplementasi
- API query laporan/transaksi/master; dashboard metrics; import/rollback; editing/soft delete/restore; saved views; share link CRUD; sandbox Excel; chart/pivot; export.
- Test database MySQL asli, browser E2E, rate/CSRF integration test; butuh npm & DB di local.
- Token refresh replay/reuse alerts dan housekeeping expired sessions; wajib ditinjau sebelum deployment.

## Catatan keamanan
- Katalog permission tidak memakai roles. `READ_ONLY` untuk share perpetual; kode admin tertentu tidak dapat diberikan melalui share.
- Audit menyimpan label aktor/sesi, tidak menyimpan token mentah atau password.
- `user_permissions` mapping dapat berubah, tetapi `access_audit_logs` menyimpan jejak yang tidak dapat dimutasi melalui API.
- `assertReportScope` tersedia sebagai guard untuk dipakai di SETIAP query/read-path pada fase berikutnya. Jangan membangun query tanpa scope guard.
- Status `import_batches` menunggu implementasi parser/review/commit. Tidak melakukan auto-import.
- Manual DB changes, direct SQL dan user DB dengan akses penuh dapat melewati guard aplikasi; backup, least privilege dan kontrol DB tetap penting.
