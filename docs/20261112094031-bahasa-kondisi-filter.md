# Bahasa kondisi filter

Pilihan kondisi pada filter kolom menggunakan istilah Inggris: Contains, Not contains, Equals, Starts with, dan Ends with. Nilai dan cara kerja filter tetap sama.

Perubahan ada di `client/src/features/explorer/components/ExplorerGridHeader.jsx`. File tersebut bagian dari migrasi AG Grid yang masih belum di-commit. Patch dan ZIP batch ini mencakup perubahan AG Grid yang sedang dikerjakan. Integrasi manual: ganti teks kelima opsi pada select kondisi dengan teks di atas.

Pemeriksaan dilakukan dengan meninjau perubahan teks; automated test tidak dijalankan sesuai arahan.
