# KOP Explorer — TASK 8D Final QA & Security

## Perubahan kode pada TASK 8D

1. Semua respons API `/api/v1` diberi `Cache-Control: no-store` sebelum rute autentikasi dan Explorer dijalankan. Tujuannya menghindari penyimpanan data kas, metadata, atau respons sesi pada cache browser/proxy.
2. Pada Share Link yang terikat Saved View, daftar `GET /reports` dan detail `GET /reports/:id` sekarang hanya menunjukkan laporan yang **benar-benar memiliki baris yang lolos filter view tetap**. Pemeriksaan dilakukan di server, menggunakan `buildTransactionWhere` yang juga dipakai untuk transaksi/grafik/pivot/export. Scope `report` tetap berlaku.
3. Tambahan tes regresi untuk kebijakan cache, metadata laporan tersaring, CSRF/Origin, rotasi/revoke session, permission export, dan konfigurasi HTTPS produksi.

Tidak ada perubahan schema database, data keuangan, migrasi, ataupun dependency.

## Hasil pemeriksaan di lingkungan penyusun

- Client: **31/31 tes lulus**.
- Tes keamanan tambahan: **6/6 lulus**.
- Syntax: **107 file backend/test lulus**.
- Full backend suite: **84 lulus, 1 tidak dapat dijalankan** karena modul `exceljs` tidak terpasang di lingkungan ini (`ERR_MODULE_NOT_FOUND`). Tes tersebut **harus lulus di lokal** setelah `npm install`.
- Build Vite, tes MySQL end-to-end, deploy HTTPS, penetration test, dan vulnerability audit: **belum diverifikasi di sini**.

Tes regresi baru sebagian merupakan *source-contract checks*, bukan pengganti tes integrasi keamanan.

## Tes wajib sebelum menganggap versi siap digunakan

1. Dari root project jalankan `npm install`, `npm run test -w client`, `npm run test -w server`, `npm run check -w server`, `npm run build -w client`, `npm run db:verify -w server`.
2. Dengan akun Admin login dan Share Link di browser Incognito, bandingkan `GET /api/v1/reports`, `GET /api/v1/reports/:id`, `/transactions`, `/explorer/chart`, `/explorer/pivot`, dan `/explorer/export`. Untuk link satu laporan atau Saved View yang dibatasi filter, metadata dan data di luar izin **tidak boleh terlihat**. Link tanpa `explorer.export` harus mendapat 403 ketika export.
3. Buka DevTools Network: respons `/api/v1/auth/me` dan `/api/v1/transactions` seharusnya mengandung `Cache-Control: no-store`. Tes login dua tab tidak boleh lagi gagal CSRF akibat token berganti (perbaikan CSRF dua tab yang pernah dipasang lokal harus tetap dipertahankan).
4. Putar token Share Link dan cabut link, lalu pastikan URL lama **dan sesi Incognito yang sudah login** sama-sama ditolak. Jangan mengirim nilai token/kuki ke chat/log.
5. Gunakan database dummy untuk uji import, edit, rollback konflik dan restore. Lakukan **backup serta uji restore** database sebelum menaruh data asli.
6. Jalankan `npm audit` dan `npm audit --omit=dev`, evaluasi temuan satu per satu. Jangan gunakan `npm audit fix --force` tanpa review risiko breaking changes.
7. Untuk deploy: wajib HTTPS, `NODE_ENV=production`, `SESSION_COOKIE_SECURE=true`, `CLIENT_ORIGIN=https://...` tepat satu origin tepercaya, dan simpan file `.env` serta kredensial di luar repo. Periksa reverse proxy, izin database minimal, dan akses backup.

## Batas yang belum tertutup otomatis

- `IMPORT_DRAFT_RETENTION_DAYS` tersedia sebagai konfigurasi, tetapi **proses pembersihan berkala payload draft** belum terimplementasi. Sebelum produksi, tetapkan mekanisme retensi yang menjaga bukti audit namun membuang data Excel sementara secara terjadwal.
- Belum ada bukti hasil `npm audit` terkini/penilaian dependency dari mesin instalasi sebenarnya.
- Belum ada hasil uji beban, pemulihan bencana, tes keamanan dinamis, atau verifikasi lingkungan produksi.
- Eksport Excel menyertakan ID/versi untuk referensi, tetapi proses impor ulang belum menggunakan ID/versi sebagai jalur matching yang terjamin.

**Status:** fitur v1 kandidat rilis untuk pengujian internal; **belum dapat dinyatakan production-ready** sampai pengujian deployment, keamanan dependency, retensi dan backup/restore tuntas.
