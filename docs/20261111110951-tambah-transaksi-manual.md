# Tambah transaksi manual

## Perubahan

- Daftar Transaksi memiliki tombol **Tambah transaksi** di sisi kanan judul. Form tabel memungkinkan beberapa baris dimasukkan sekaligus sebelum **Validasi & simpan**.
- Server memeriksa periode tanggal, nominal, akun, departemen, PIC, dan kecocokan transaksi. Semua baris disimpan dalam satu transaksi database dan dicatat pada riwayat transaksi. Fitur memakai izin `transactions.create` yang sudah ada.
- Preview Excel memiliki bagian **Baris tambahan manual** sebelum validasi resmi. Baris tambahan dikirim bersama Excel, ikut pemeriksaan dan review batch, serta diberi label **Input manual**. Data belum aktif sampai batch di-commit.
- Tabel mengikuti komponen HTML yang sudah dipakai proyek; tidak menambahkan AG Grid atau dependency baru. Kolom KOP/depo/cabang tetap di luar perubahan ini.

## Pemeriksaan

- `npm test`: lulus, 113/113.
- `npm run lint`: lulus.
- `npm run check -w server`: lulus, 117 file.
- `npx vite build --configLoader runner`: lulus. Build standar Vite memakai esbuild gagal karena sandbox menolak akses ke direktori induk workspace; config loader runner menyelesaikan build tanpa perubahan konfigurasi proyek.
- Prettier pada seluruh file yang berubah: lulus. Pemeriksaan repo penuh masih menandai empat file server lama yang tidak terkait: `src/middlewares/errorHandler.js`, `src/scripts/bootstrapAdmin.js`, `src/scripts/seedPermissions.js`, dan `tests/permissions.test.js`.
