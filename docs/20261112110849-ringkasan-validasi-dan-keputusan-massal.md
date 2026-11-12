# Ringkasan masalah validasi dan keputusan massal

## Perubahan

- Validasi backend mengelompokkan pesan masalah yang sama dan menghitung jumlah baris terdampak. Memilih pesan akan memfilter hasil per baris; klik pesan yang sama lagi untuk menghapus filter.
- Review commit memiliki filter status dengan jumlah baris dan pagination sesuai status terpilih.
- Keputusan massal berlaku untuk semua baris pada status yang dipilih, termasuk halaman lain. Keputusan tetap berada di draft sampai pengguna menekan tombol commit.
- Keputusan per baris tetap dapat mengesampingkan keputusan massal. Baris invalid tidak menyediakan keputusan massal karena perlu ditinjau atau diperbaiki terlebih dahulu.
- Tidak ada perubahan schema atau migration.

## File yang berubah

- `client/src/features/imports/api/importsApi.js`
- `client/src/features/imports/components/ImportCommitReviewPanel.jsx`
- `client/src/features/imports/components/ImportInspectorModal.css`
- `client/src/features/imports/components/OfficialImportDraftResults.jsx`
- `server/src/features/imports/imports.commit.js`
- `server/src/features/imports/imports.routes.js`
- `server/src/features/imports/imports.service.js`
- `server/src/features/imports/imports.validation.js`

## Integrasi

Patch untuk perubahan ini ada di `docs/20261112110849-ringkasan-validasi-dan-keputusan-massal.patch`; versi unified diff juga tersedia di file `.diff` dengan timestamp yang sama. Dari root repository:

```bash
git apply --check docs/20261112110849-ringkasan-validasi-dan-keputusan-massal.patch
git apply docs/20261112110849-ringkasan-validasi-dan-keputusan-massal.patch
```

ZIP `docs/20261112110849-ringkasan-validasi-dan-keputusan-massal.zip` memuat hanya delapan file source yang berubah, panduan ini, serta file patch dan diff. Sebagai fallback manual, ekstrak ZIP di root repository dan ganti file pada path yang sama. File JSX di ZIP lengkap sehingga dapat digunakan sebagai pengganti utuh jika patch tidak bisa diterapkan.

## Pemeriksaan

- `node --check` berhasil untuk file service, routes, validation, dan commit backend.
- Prettier berhasil mem-parsing dan memeriksa format seluruh file yang berubah.
- `git diff --check` berhasil.
- Automated tests dan build tidak dijalankan, mengikuti arahan untuk tidak menjalankan test pada batch ini.
