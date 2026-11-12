# Filter header AG Grid

Header kolom memiliki input filter. Ketik lalu tekan Enter atau pindahkan fokus untuk menerapkan; tombol Hapus filter kolom membersihkan seluruh filter header. Filter memakai pencarian bagian teks dan digabungkan dengan filter sistem serta cakupan akses di server. Nominal menerima penulisan seperti `60000` dan `60.000`; tanggal memakai `YYYY-MM-DD`.

Filter berlaku untuk seluruh hasil lintas halaman serta ikut pada export dan Saved View. Ringkasan tetap mengikuti tahun, bulan, dan Asal KOP sebagaimana sebelumnya. Tombol detail dan badge periode dirapikan agar tidak memanjang.

Perubahan mencakup komponen ExplorerGridHeader, ExplorerTransactionGrid, ExplorerTable, ExplorerHome, CSS tabel, dan validasi serta query Explorer dan Saved View. Patch disusun terhadap commit terakhir dan juga mencakup migrasi AG Grid sebelumnya yang masih belum di-commit. Integrasi manual: terapkan patch pada sumber sebelum migrasi AG Grid, atau salin file yang disertakan pada ZIP. Restart frontend dan server; tidak memerlukan migration.

Pemeriksaan: lint komponen dan server, build frontend, serta pemeriksaan patch. Automated test tidak dijalankan sesuai arahan; tampilan dan interaksi browser belum diverifikasi.
