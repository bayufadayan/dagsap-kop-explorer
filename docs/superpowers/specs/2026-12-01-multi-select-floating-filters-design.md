# Checklist filter floating tools

## Tujuan dan cakupan

Memudahkan pengguna menggabungkan beberapa pilihan dalam filter data tanpa berpindah-pindah dan tanpa kehilangan hubungan yang jelas antara tab Asal KOP dan hasil. Checklist berlaku untuk Divisi, Kode akun, Asal KOP, Departemen, dan Jenis record di floating tools. Periode tanggal tetap mengikuti kontrolnya sendiri.

## Pendekatan

- **Dipilih:** pertahankan tab sebagai navigasi satu Asal KOP, dan gunakan tab ALL untuk hasil gabungan beberapa Asal KOP. Checklist dapat dibuka dari tab mana saja. Tab menyesuaikan jumlah Asal KOP yang dipilih.
- Alternatif: beberapa tab Asal KOP aktif sekaligus. Tidak dipilih karena mengubah arti tab dan membingungkan hubungan tab dengan kontrol periode.
- Alternatif: mewajibkan pengguna pindah ke ALL sebelum memilih beberapa Asal KOP. Tidak dipilih karena menambah langkah.

## Perilaku yang disepakati

- Masing-masing filter mendukung nol, satu, atau beberapa pilihan. Pilihan dalam filter yang sama digabung dengan OR; filter yang berbeda diterapkan bersama dengan AND.
- Saat memilih dua atau lebih Asal KOP, tab ALL aktif dan tabel menampilkan gabungan yang dipilih. Saat tersisa satu, tab Asal KOP tersebut aktif; saat tidak ada pilihan, tab ALL aktif dan semua Asal KOP yang diizinkan ditampilkan.
- Pengguna tetap bisa memilih Asal KOP lain langsung dari filter, tanpa terlebih dahulu pindah tab. Memilih tab satu Asal KOP mengganti pilihan Asal KOP menjadi tab tersebut; memilih ALL lewat tab menghapus pilihan Asal KOP aktif.
- Saat beberapa Asal KOP dipilih, tampilkan penanda ringkas pada filter aktif, misalnya “Asal KOP: 2 dipilih”, agar tab ALL tidak menyembunyikan adanya filter.
- Kontrol tahun dan bulan per Asal KOP tetap hanya tampil pada satu tab Asal KOP. Ketika berpindah ke beberapa Asal KOP atau ALL, preferensi periode yang tersimpan untuk masing-masing origin tidak dihapus atau diterapkan diam-diam; kembali ke satu origin memulihkan preferensinya.

## Keputusan rancangan untuk ditinjau

- Checklist tetap terbuka ketika pengguna mencentang lebih dari satu pilihan; tampilkan pencarian seperti kontrol saat ini dan label ringkas jumlah pilihan. Perubahan diterapkan langsung, mengikuti perilaku filter sekarang.
- Sediakan cara mengosongkan pilihan tiap filter serta reset semua; tanpa pilihan berarti semua nilai yang diizinkan. Pilihan “Belum diisi” tetap dapat digabung dengan nilai yang terisi.
- Komponen harus tetap bisa dipakai dengan keyboard, pembaca layar, dan perangkat sentuh, serta mengikuti desain KOP Explorer yang ada.
- Cakupan yang sama diterapkan ke tabel, grafik, pivot, detail/posisi, ekspor, saved view, dan tautan berbagi. Data serta filter satu nilai lama tetap kompatibel; batas izin dan scope share tidak boleh diperluas.
- Ringkasan yang mensyaratkan satu Asal KOP hanya tampil ketika syaratnya terpenuhi. Jangan menggabungkan saldo lintas Asal KOP secara tersirat.

## Batasan

Pertahankan fitur dan identitas visual yang ada. Tidak diperlukan migrasi database semata-mata untuk pilihan filter; detail format API dan kompatibilitas ditentukan dalam rencana implementasi setelah rancangan ini disetujui.
