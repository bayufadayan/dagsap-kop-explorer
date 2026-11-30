---
name: bay-backend
description: Ikuti preferensi Bayu untuk struktur backend Express, pemisahan utility dan service, kontrak API, validasi, permission, serta kompatibilitas Sequelize dan MySQL saat membuat atau mengubah kode backend proyek ini.
---

# Bay Backend

Terapkan aturan ini saat membuat atau mengubah kode backend di `server/`. Ikuti juga aturan bersama dalam `AGENTS.md` di root repository.

## Struktur dan Tanggung Jawab

- Ikuti struktur feature, middleware, shared utility, konfigurasi, dan database yang sudah digunakan proyek.
- Tempatkan helper yang reusable di file terpisah sesuai cakupannya: dalam feature bila khusus feature tersebut, atau lokasi shared yang sudah ada bila lintas feature.
- Gunakan utility untuk fungsi JavaScript murni. Buat service hanya jika ada business logic atau orkestrasi yang jelas.
- Jangan membuat helper atau service untuk logika sederhana yang hanya dipakai sekali tanpa manfaat yang jelas.
- Pisahkan blok logika berdasarkan tanggung jawab; hindari membuat layer atau abstraksi tambahan tanpa kebutuhan.

## API, Validasi, dan Permission

- Ikuti pola route, handler, validasi input, response, dan error handling yang sudah digunakan feature terkait.
- Pertahankan pengecekan autentikasi, permission, dan scope data di backend sesuai pola proyek.
- Pertahankan kompatibilitas kontrak API dengan frontend; jangan mengubah bentuk response atau workflow di luar tugas yang diminta.

## Database

- Ikuti pola model Sequelize, migration, relasi, constraint, dan penamaan yang sudah digunakan.
- Gunakan Sequelize CLI dan migration untuk perubahan schema sesuai setup proyek.
- Ikuti pola transaction dan audit yang sudah ada pada mutasi terkait; pertahankan kompatibilitas backend dan database.
- Jangan menghapus fitur atau data untuk mempermudah implementasi perubahan.

## Verifikasi

- Jalankan perintah npm dari `server/`, bukan root repository.
- Sesuaikan pemeriksaan dengan perubahan: `npm run test`, `npm run check`, dan `npm run lint`.
- Untuk perubahan database atau integrasi API, uji bagian yang berubah pada environment development yang sesuai. Bedakan hasil test static/mock dari pengujian database atau API sungguhan dalam laporan.
