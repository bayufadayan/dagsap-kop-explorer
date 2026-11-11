# Filter hasil validasi backend

Kotak jumlah pada hasil validasi backend dapat diklik untuk menyaring daftar baris berdasarkan kategori, dengan tampilan kotak yang sama seperti sebelumnya. Klik kategori yang sama sekali lagi atau pilih jumlah baris untuk kembali menampilkan semua. Kategori master mencakup baris yang memiliki masalah master atau perbedaan nama akun.

Filter dijalankan di server agar mencakup semua halaman hasil. Perubahan berada di `OfficialImportDraftResults.jsx`, `ImportInspectorModal.css`, `importsApi.js`, `imports.routes.js`, dan `imports.service.js`. Mulai ulang frontend dan backend agar perubahan terbaca. Tidak ada migration atau seed baru.
