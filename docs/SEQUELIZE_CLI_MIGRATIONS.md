# Sequelize CLI migrations

Migration sekarang dijalankan melalui `sequelize-cli`, bukan runner custom. Aplikasi tetap ESM. Config CLI dan 17 migration awal memakai CommonJS `.cjs`; schema, indeks, constraints, dan urutan foreign key tetap sama.

Timestamp migration awal berasal dari waktu aktual UTC saat konversi, dengan detik berurutan. UTC mengikuti generator bawaan CLI. Tidak ada `package.json` tambahan di folder migration atau seeder. Ganti ekstensi hasil generator CLI dari `.js` ke `.cjs` sebelum pertama kali dijalankan. Folder model aplikasi tetap ESM.

## Database yang sudah memakai runner lama

1. Siapkan backup database dan pastikan proses migration lain tidak sedang berjalan.
2. Dari root project, jalankan:

   ```powershell
   npm install
   npm run db:migrate:adopt
   npm run db:migrate:status
   npm run db:verify -w server
   ```

`db:migrate:adopt` hanya mengganti nama pada `SequelizeMeta`, dalam satu database transaction. Pemetaan lama ke baru ada di `server/src/database/legacy-migrations.json`. Tidak ada tabel bisnis dibuat ulang atau data bisnis diubah. Perintah ini idempotent dan juga mendukung database yang baru menyelesaikan sebagian migration awal secara berurutan.

Jika ada nama ganda, riwayat tidak berurutan, migration lama yang tidak dikenal, atau tabel yang tidak cocok dengan riwayat, proses ditolak sebelum update. Periksa kondisi database tersebut; jangan menghapus `SequelizeMeta` atau menandai migration selesai tanpa memeriksa schema.

Setelah adopsi berhasil, migration yang sebelumnya terpasang harus berstatus `up`. Baru jalankan `npm run db:migrate` untuk migration yang benar-benar masih pending. Jangan menjalankan migrate atau undo sebelum adopsi pada database lama.

## Database development baru

Isi `server/.env` dengan database development yang dituju, kemudian dari root:

```powershell
npm run db:create
npm run db:migrate
npm run db:seed
npm run db:verify -w server
npm run db:seed:admin
```

`db:create` memerlukan akun MySQL yang berhak membuat database. Jika database sudah dibuat manual, lewati perintah tersebut. Seed permission tetap menggunakan `db:seed`. Admin dapat dibuat lewat seeder CLI `db:seed:admin` atau bootstrap lama; tidak perlu menjalankan keduanya. Isi `ADMIN_BOOTSTRAP_PASSWORD` minimal 14 karakter di `server/.env` sebelum membuat admin.

## Perintah harian

| Perintah dari root | Fungsi |
| --- | --- |
| `npm run db:migrate` | Jalankan migration pending |
| `npm run db:migrate:status` | Lihat status migration |
| `npm run db:migrate:undo` | Jalankan `down` migration terakhir |
| `npm run db:migrate:undo:all` | Jalankan semua `down`, dari yang terakhir |
| `npm run db:migration:generate -- --name add-example-column` | Buat migration baru dengan timestamp aktual CLI |

Perintah yang sama tersedia dari folder `server/`. Config membaca `server/.env` dan menerima override environment proses. Pilihan `--env` menentukan konfigurasi CLI, tetapi nama database tetap berasal dari `DATABASE_NAME`; `--env test` tidak otomatis memilih database terpisah.

Migration hasil generator `.js` menggunakan CommonJS. Ubah ekstensi menjadi `.cjs`, lalu isi fungsi `up`/`down`. Jangan mengganti nama file setelah diterapkan karena nama tersebut dicatat dalam `SequelizeMeta`. Jangan mengubah migration yang sudah diterapkan; buat migration baru. `db:verify` memeriksa tabel dari migration bernama `TIMESTAMP-create-NAMA_TABEL`, sedangkan migration perubahan seperti `add-*` tetap dijalankan normal oleh CLI.

## Seeder admin

Seeder `20261029041607-seed-admin.cjs` menggunakan username `admin` dan nama tampilan `Administrator` secara default. Keduanya dapat diubah melalui `ADMIN_BOOTSTRAP_USERNAME` dan `ADMIN_BOOTSTRAP_DISPLAY_NAME`. Password wajib berasal dari `ADMIN_BOOTSTRAP_PASSWORD`, minimal 14 karakter, dan disimpan sebagai hash bcrypt dengan cost 12.

```powershell
npm run db:seed
npm run db:seed:admin
```

`db:seed:all` juga tersedia untuk menjalankan seluruh seeder CLI. Riwayat seed dicatat pada tabel operasional `SequelizeData`. Akun yang sudah ada dilewati tanpa perubahan password, status aktif, atau permission. Jika username belum ada tetapi database sudah memiliki user lain, seeder menolak membuat admin tambahan, mengikuti batas bootstrap pertama yang sudah ada.

Pembuatan akun, pemberian seluruh permission katalog, dan audit akses dilakukan dalam satu transaction. Setelah berhasil, hapus password bootstrap dari environment. `down` seeder admin sengaja menolak penghapusan otomatis karena akun dapat terhubung ke sesi dan audit append-only. Ini tidak mengubah dukungan rollback migration schema.

Rollback schema berbeda dari rollback import pada UI. Migration awal memiliki `down` berupa penghapusan tabel. Gunakan pada database dummy atau setelah menilai data yang akan hilang. MySQL DDL dapat auto-commit sehingga kegagalan DDL tidak selalu dapat dipulihkan melalui database transaction.

## Integrasi manual dan verifikasi

Gunakan patch yang disertakan agar 17 nama file lama dan runner `server/src/scripts/migrate.js` dihapus dengan benar. Jika memakai ZIP, lakukan penghapusan tersebut sesuai daftar file, lalu salin seluruh file baru/pengganti; ZIP berisi replacement lengkap untuk file yang diubah. Jangan menyisakan migration lama bersama versi timestamp karena CLI dapat memuat keduanya.

```powershell
git apply --check <lokasi>/sequelize-cli-migrations.patch
git apply <lokasi>/sequelize-cli-migrations.patch
npm install
npm run test -w server
npm run check -w server
```

Tes mencakup pemuatan 17 migration oleh engine yang dipakai CLI, urutan foreign key saat `up`/`down`, serta adopsi metadata dengan database mock. Verifikasi SQL MySQL nyata dan perubahan database tetap harus dilakukan pada database dummy. Implementasi ini tidak menjalankan migrate, undo, atau adopsi terhadap database lokal.

Hasil verifikasi setelah penambahan seeder admin: 107/107 tes backend lulus, pemeriksaan sintaks 114 file lulus, lint dan format file JS/CJS yang berubah lulus. Tes admin memeriksa hash bcrypt, permission, audit, idempotensi, penolakan input tidak valid, dan rollback transaction saat audit gagal. Operasi schema dan SQL dari `up`/`down` seluruh 17 migration dibandingkan dengan versi sebelum konversi dan identik. Generator CLI berhasil membuat migration contoh pada folder pengujian terpisah.

Instalasi dependency melaporkan 7 temuan audit (4 moderate, 3 high) pada keseluruhan dependency tree. Temuan tersebut tidak diperbaiki otomatis sebagai bagian perubahan migration ini.
