# Kas Operasional DEE — Foundation v1.1

Scaffold **baru** berdasarkan Technical Design v1.1 (17 tabel). Bukan modifikasi project KOP legacy dan **tidak** berisi transaksi perusahaan, laporan asli, atau password contoh.

## Apa yang sudah ada?

- Monorepo sederhana: `client/` React + Vite + Bootstrap, `server/` Express + Sequelize + MySQL.
- **17 file migration** dan **17 model**, dengan constraints/index/FK, termasuk generated unique key saldo awal aktif, audit akses, import review/rollback metadata.
- Seed katalog **17 permissions**, tanpa roles, dan bootstrap satu user pengelola pertama melalui environment. Permission awal admin diberikan semua.
- Auth dasar bekerja melalui opaque session di DB: login, `/auth/me`, logout, refresh (rotating credentials), endpoint share token redeem (share links belum bisa dibuat dari UI), pengecekan permission/revoke pada request.
- Proteksi origin + CSRF header/cookie, session cookie HttpOnly, rate limit login/redeem, Helmet dan CORS.
- API pengelolaan permission akun dengan audit `access_audit_logs` dalam database transaction yang sama.
- React shell (login dan landing Explorer kosong) dengan karakter hijau/putih. Tidak menampilkan data palsu atau tombol fitur yang belum tersedia sebagai aksi nyata.
- Smoke tests static untuk 17 migrations, urutan foreign key dan daftar permission.

**Belum dibuat pada Foundation:** transaksi/Explorer read endpoints, import parser, master CRUD, Saved View management, pembuatan share links, ekspor, soft delete/restore, Safe Rollback engine, Temporary Excel Explorer. Tabel dan kontrak sudah siap sebagai landasan tahap selanjutnya; jangan menganggap fitur ini tersedia sekarang.

## Persyaratan

- Node.js **22+** dan npm **10+**
- MySQL **8.0.16+** (CHECK constraint diperlukan; gunakan 8.0.30+ jika memungkinkan)
- Port `3000` untuk backend dan `5173` untuk frontend
- Koneksi ke npm registry **untuk instalasi dependency**

## 1. Buat database **kosong khusus development**

Login ke MySQL sebagai user admin lalu sesuaikan password pribadi di bawah:

```sql
CREATE DATABASE kop_explorer_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'kop_dev'@'127.0.0.1' IDENTIFIED BY 'PASSWORD_DEV_YANG_UNIK';
GRANT ALL PRIVILEGES ON kop_explorer_dev.* TO 'kop_dev'@'127.0.0.1';
```

Jangan gunakan database produksi atau data perusahaan saat menguji migrasi. Password dalam contoh SQL harus diganti, jangan di-commit.

## 2. Konfigurasi env

Dari root project:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit `server/.env`: `DATABASE_NAME`, `DATABASE_HOST`, `DATABASE_USER`, `DATABASE_PASSWORD`, dan `CLIENT_ORIGIN` jika alamat frontend berbeda dari bawaan. Untuk beberapa origin, pisahkan dengan koma; production hanya menerima HTTPS. Di Windows tanpa `cp`, salin file melalui File Explorer.

Untuk development, `SESSION_COOKIE_SECURE=false` diperbolehkan. Di production set true dan gunakan HTTPS (termasuk reverse proxy yang sesuai).

## 3. Install dependency, migration dan permission

Install dependency backend dan siapkan database dari folder `server`:

```bash
cd server
npm install
npm run db:migrate
npm run db:seed
npm run db:verify
```

Install dependency frontend secara terpisah dari root project:

```bash
cd client
npm install
```

Perintah database berikutnya dijalankan dari folder `server`.

Perintah `db:migrate` memakai Sequelize CLI dengan konfigurasi `server/.sequelizerc` dan `server/src/config/sequelize-cli.cjs`. File migration memakai timestamp UTC dan CommonJS, sedangkan aplikasi tetap ESM. `SequelizeMeta` mencatat migration yang sudah dijalankan dan **bukan** tabel bisnis ke-18. Tidak ada `sequelize.sync({ alter: true })`.

**Database dari runner lama:** sebelum menjalankan migrate atau undo, baca [panduan perpindahan ke Sequelize CLI](docs/SEQUELIZE_CLI_MIGRATIONS.md), lalu jalankan `npm run db:migrate:adopt` sekali untuk menyesuaikan nama pada `SequelizeMeta`. Jangan menjalankan ulang migration awal pada database yang sudah berisi tabel.

**Perhatian MySQL:** DDL dapat auto-commit. Jika suatu migration gagal di tengah (misalnya CHECK/index tidak kompatibel), jangan asal rerun pada schema setengah jadi. Periksa error dan gunakan database development kosong untuk mengulang pengujian. Gunakan `npm run db:migrate:status` untuk status, `npm run db:migrate:undo` untuk membatalkan migration terakhir, atau `npm run db:migrate:undo:all` untuk semuanya. Undo migration pembuat tabel akan menghapus tabel beserta datanya; uji di database dummy.

**Saldo awal di hosting:** jalankan migration saat aplikasi tidak melakukan penulisan transaksi. Untuk database yang sudah ada atau migration yang gagal di tengah, periksa struktur dan riwayat terlebih dahulu; migration berhenti jika kolom atau trigger yang belum dikenali sudah ada. Perubahan file migration yang sudah tercatat tidak dijalankan ulang otomatis. Jangan hapus kolom, trigger, indeks, atau riwayat untuk memaksa migration berjalan.

Pemeriksaan berikut hanya membaca keadaan database yang dipilih:

```sql
SELECT VERSION() AS versi, @@lower_case_table_names AS nama_tabel;
SHOW TABLES LIKE '%equelizemeta%';
SHOW FULL COLUMNS FROM transactions LIKE 'active_opening%';
SHOW INDEX FROM transactions;
SHOW TRIGGERS WHERE `Table` = 'transactions';
```

Periksa juga izin membuat trigger dan isi tabel riwayat migration yang benar sebelum memutuskan langkah pemulihan. Nama `SequelizeMeta` dan `sequelizemeta` dapat berbeda tergantung pengaturan server.

## 4. Seeder Admin pertama

Sementara tambahkan pada `server/.env`:

```dotenv
ADMIN_BOOTSTRAP_USERNAME=admin
ADMIN_BOOTSTRAP_DISPLAY_NAME=Administrator
ADMIN_BOOTSTRAP_PASSWORD=GANTI_DENGAN_PASSWORD_PANJANG_UNIK_MINIMAL_8_KARAKTER
```

Lalu:

```bash
npm run db:seed:admin
```

Seeder CLI membuat admin jika **belum ada user**, memberikan seluruh permission katalog, dan mencatat audit dengan actor `system/seeder` dalam transaction yang sama. Jika username sudah ada, akun tersebut dilewati tanpa mengubah password, status, atau permission. Riwayat seeder dicatat pada `SequelizeData`. Setelah selesai, **hapus baris password bootstrap** dari `.env`. Username default adalah `admin`; jangan memakai password contoh sebagai password nyata.

`npm run db:seed:all` menjalankan seluruh seeder CLI. Perintah bootstrap lama `npm run db:bootstrap` tetap tersedia sebagai alternatif dan tidak perlu dijalankan bersama seeder. Seeder admin tidak mendukung undo otomatis agar akun dan audit yang sudah terhubung tidak dihapus.

## 5. Jalankan project

Jalankan backend dari root project di terminal pertama:

```bash
cd server
npm run dev
```

Jalankan frontend dari root project di terminal kedua:

```bash
cd client
npm run dev
```

Akses:

- Frontend: http://localhost:5173
- API live check: http://localhost:3000/api/v1/health/live
- API readiness check (MySQL): http://localhost:3000/api/v1/health

Login dengan akun bootstrap. Halaman Explorer yang masih kosong memang disengaja karena modul data belum dibangun.

## 6. Endpoint aktif di Foundation

| Method | Route (awalan `/api/v1`) | Perlindungan |
|---|---|---|
| GET | `/health/live` | public, hanya server |
| GET | `/health` | public, cek database (tidak ungkap connection string) |
| GET | `/auth/csrf` | public, set cookie CSRF |
| POST | `/auth/login` | username/password, rate limit, CSRF |
| GET | `/auth/me` | access session cookie |
| POST | `/auth/refresh` | refresh cookie, rotasi credential, CSRF |
| POST | `/auth/logout` | revoke session, CSRF |
| POST | `/access/redeem` | share secret, rate limit, CSRF; **belum ada UI pembuat link** |
| GET | `/permissions` | akun login + `users.permissions.manage` |
| GET | `/users` | akun login + `users.permissions.manage` |
| GET | `/users/:id/permissions` | akun login + `users.permissions.manage` |
| PUT | `/users/:id/permissions` | akun login + `users.permissions.manage`, audit atomik |

Sesi cookie `kop_access`, `kop_refresh` bersifat HttpOnly; `kop_csrf` dapat dibaca frontend. HTTP mutation harus membawa header `Origin: http://localhost:5173` dan `X-CSRF-Token`. Axios frontend mengurus token CSRF. Secret share ditaruh pada URL fragment `#token=...` (tidak masuk request HTTP sebelum redeem) dan langsung dibersihkan di browser.

**Jangan expose** `server/.env`, database, atau admin bootstrap command ke client. Tidak ada register publik.

### Contoh payload PUT permission user

```json
{
  "permissions": ["explorer.view", "explorer.export"],
  "reason": "Akses pengelola data saja"
}
```

Hanya akun dengan `users.permissions.manage` yang boleh mengubah izin. Backend menolak pencabutan izin manajemen permission milik akun yang sedang melakukan operasi itu sendiri (mencegah self-lockout awal).

## 7. Quality checks

Jalankan pemeriksaan backend dari root project:

```bash
cd server
npm run test
npm run check
npm run lint
```

Jalankan pemeriksaan frontend dari root project:

```bash
cd client
npm run test
npm run lint
npm run build
```

Test backend menjalankan `node:test`, menguji daftar permission, 17 migrations, urutan FK, dan invariant opening balance secara **static/mock**, **bukan** menjalankan MySQL. Setelah MySQL tersedia, jalankan migration pada **database dummy** lalu `npm run db:verify` dari `server`, dan pastikan login/logout/permission update. Pengujian transaksi SQL sungguhan serta browser perlu dilakukan setelah dependency terpasang.

## 8. Struktur proyek (bagian yang sudah diimplementasi)

```text
kop-explorer-foundation/
├── client/
│   ├── src/api/client.js
│   ├── src/features/auth/LoginPage.jsx (+ CSS)
│   ├── src/features/home/ExplorerHome.jsx (+ CSS)
│   ├── src/stores/useAuthStore.js
│   ├── src/App.jsx, main.jsx, styles/global.css
│   └── package.json, package-lock.json, vite.config.js, .env.example
├── server/
│   ├── src/config/{env,database}.js
│   ├── src/database/models/                 # 17 models + index
│   ├── .sequelizerc                         # Sequelize CLI paths
│   ├── src/database/migrations/             # 17 timestamped CommonJS migrations
│   ├── src/features/auth/                   # login/me/refresh/logout
│   ├── src/features/access/                 # redeem, session service
│   ├── src/features/permissions/            # user permission CRUD terbatas
│   ├── src/middlewares/                    # auth/CSRF/error handler
│   ├── src/scripts/                        # migrate/verify/seed/bootstrap
│   ├── tests/                              # node:test
│   └── package.json, package-lock.json, .env.example
├── docs/                                   # Technical Design v1.1 asli
└── .gitignore
```

## 9. Tahap pengembangan setelah Foundation

Ikuti `docs/KOP_EXPLORER_IMPLEMENTATION_PLAN_V1_1.md`: mulai dengan read path `reports`/`transactions` dan Explorer table/filter/detail, lanjut master, import engine, revision/rollback, sharing dan preview lokal. Jangan melakukan hard delete transaksi atau master melalui API. Semua mutasi bisnis nantinya wajib mengisi audit/revisions dan menegakkan scope di backend.

> **Status verifikasi saat ZIP dibuat:** `node --test` (4 tests) dan `node --check` backend lulus. `npm install`, migration MySQL nyata, API login end-to-end, dan Vite build **belum diuji** karena registry npm dan database MySQL tidak tersedia di lingkungan build. Jangan deploy ke production tanpa pengujian tersebut.
