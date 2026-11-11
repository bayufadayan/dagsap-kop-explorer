# Integrasi manual — KOP Explorer points 1–3

Perubahan mencakup parser impor laporan, ringkasan saldo mode sementara, serta tabel panjang dengan header tetap di mode sementara. Tidak ada migrasi database.

## Cara menerapkan

1. Pastikan checkout berada pada branch yang sesuai dengan source project.
2. Dari root repository, jalankan `git apply --check handoff/point-1-3/kop-explorer-point-1-3.patch`.
3. Jika pemeriksaan berhasil, jalankan `git apply handoff/point-1-3/kop-explorer-point-1-3.patch`.
4. Jalankan pemeriksaan frontend sesuai panduan project.

ZIP hanya berisi 15 file source yang berubah. Ekstrak dari root repository agar struktur folder tetap sama. Karena perubahan sudah terpasang di workspace Codex, jangan terapkan patch ini kembali pada workspace yang sama.