# Perbaikan validasi saldo awal

Server sebelumnya memeriksa maksimal dua desimal dengan mengalikan angka Excel dengan 100. Kesalahan presisi bilangan floating point dapat membuat nominal yang valid seperti `308992410.29` dianggap memiliki desimal berlebih, sementara preview menerimanya.

Pembacaan nilai numerik di preview dan server kini menggunakan representasi angka yang sama, membatasi maksimal dua desimal, dan membentuk nominal tanpa pembulatan. Angka dengan lebih dari dua desimal tetap ditolak. Input nominal berupa teks tetap memakai aturan yang sudah ada.

Perubahan diterapkan pada `client/src/features/imports/helper/excelInspector.js` dan `server/src/features/imports/imports.parser.js`. Mulai ulang frontend dan backend; perubahan ini tidak menambahkan migration atau seed.
