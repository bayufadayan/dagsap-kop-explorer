# Usulan master Depo/Cabang saat impor

Nama Depo/Cabang baru yang terisi di Excel tidak lagi menghalangi preview. Pada Review & Commit, nama tersebut ditampilkan sebagai usulan master dengan pilihan satu per satu dan pilih semua. Nama kosong tidak diajukan; alias yang ambigu masih perlu dipilih secara manual.

Master yang disetujui dibuat bersama transaksi dalam satu transaksi database dan dicatat dalam riwayat master. Rollback memeriksa pemakaian Depo/Cabang sebelum menonaktifkan master yang dibuat melalui impor.

Pembacaan rekap yang memakai tanda `-` sebagai pengisi juga disesuaikan agar bagian rincian saldo pada contoh KOP Surabaya tidak diajukan sebagai Depo/Cabang baru.

Perubahan diterapkan di fitur impor frontend dan backend. Tidak ada migration atau seed baru; mulai ulang frontend dan backend sebelum mencoba.
