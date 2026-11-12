# Judul Data Explorer sesuai pilihan

Judul menampilkan Asal KOP serta bulan dan tahun ketika ketiganya dipilih. Nama file Excel ditampilkan di bawah judul; jika lebih dari satu file, daftar nama dapat dibuka melalui jumlah file.

Daftar file dihitung dari seluruh transaksi sesuai tahun, bulan, Asal KOP, dan cakupan server, bukan hanya halaman tabel. Nama file hanya ditampilkan kepada pengguna yang memiliki izin melihat riwayat impor dan cakupan Asal KOP file tersebut. Transaksi manual tidak dihitung sebagai file Excel.

Perubahan ada pada `client/src/features/home/ExplorerHome.jsx`, `client/src/features/home/ExplorerHome.css`, dan `server/src/features/explorer/explorer.service.js`. Restart server dan frontend setelah pembaruan. Tidak ada migration tambahan.

Patch dan diff dibuat terhadap commit terakhir. Untuk integrasi manual, terapkan penambahan `source_files` dalam `getSummary`, lalu tambahkan judul dan daftar file di `ExplorerHome` beserta aturan CSS terkait.

Pemeriksaan: syntax server dan build frontend; automated tests tidak dijalankan sesuai arahan.
