# Desain Riwayat Upload

## Tujuan

Pengelola dapat melihat siapa yang memproses file Excel, Asal KOP dan periode laporan, nama file, waktu, serta status batch import.

## Desain

- Tambahkan **Riwayat Upload** pada menu gear floating tools, sejajar dengan **Riwayat Sesi**.
- Gunakan gaya log explorer light yang sudah dipakai Riwayat Sesi: toolbar ringkas, tabel rapat, dan pagination.
- Tampilkan kolom: Waktu, Pengunggah, Asal KOP, Periode laporan, Nama file Excel, dan Status; urutkan batch terbaru lebih dulu.
- Sediakan pencarian nama file/pengunggah dan filter Asal KOP, periode, serta status. Filter dan pagination diterapkan di server.
- Gunakan izin `imports.history.view` dan cakupan Asal KOP/laporan yang berlaku. Tidak menambah permission baru.

## Pendekatan dan batasan

- Gunakan tabel `import_batches` yang sudah ada. Data filename, Asal KOP, snapshot nama pengunggah, status, `created_at`, dan periode pada `validation_summary` sudah tersedia.
- Tampilkan batch yang tercatat sejak file selesai disiapkan untuk tahap review, termasuk status lanjutannya seperti selesai, dibatalkan, atau rollback.
- `created_at` adalah waktu batch dibuat setelah parsing/validasi, bukan waktu persis request upload dimulai; tampilkan sebagai waktu proses batch.
- Upload yang ditolak sebelum batch dibuat tidak muncul dalam riwayat.
- Tidak perlu tabel baru atau migration. Jangan menambah live streaming atau ekspor pada versi ini.

## Implementasi

- Tambahkan endpoint baca riwayat import dengan pencarian, filter, cakupan aktor, urutan terbaru, dan pagination.
- Tambahkan API client dan halaman Riwayat Upload; hubungkan menu gear dengan izin yang sudah ada.
- Ambil tahun/bulan laporan dari `validation_summary` dan label status dari enum batch yang tersedia.

## Verifikasi

- Periksa pembatasan izin dan scope Asal KOP/laporan, pencarian, semua filter, pagination, urutan terbaru, serta tampilan light responsif.
- Jangan menambah atau menjalankan test otomatis tanpa permintaan pengguna.
