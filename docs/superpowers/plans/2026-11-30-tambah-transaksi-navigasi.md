# Rencana tambah transaksi dan temukan di tabel

Tujuan: transaksi manual masuk setelah mutasi lain pada tanggal yang sama dalam kelompok laporan dan Asal KOP; saldo dihitung kembali; setelah commit, pengguna dapat menemukan transaksi yang baru ditambahkan.

## Cakupan

- Tambah biasa dari Data Explorer. Beta tombol sisip di antara baris dan batas tanggal laporan ditunda.
- Pertahankan izin, scope, validasi, overwrite/versi, audit, dan transaksi atomik. Saldo tetap dihitung dari histori kelompok lengkap, tidak dari filter tabel.
- Response commit menyertakan identitas transaksi yang benar-benar baru, dalam urutan input; overwrite dan skip tidak dianggap transaksi baru. Kegagalan navigasi setelah commit tidak boleh dilaporkan sebagai kegagalan simpan atau mendorong penyimpanan ulang.
- Tambahan per tanggal harus deterministik pada batch yang sama, paralel, lintas impor/manual, serta setelah impor berikutnya. Jangan mengandalkan UUID acak atau jam aplikasi sebagai satu-satunya bukti urutan. Tentukan mekanisme database dengan migration dan penguncian yang sesuai setelah mengaudit pola migrasi dan transaksi yang ada.
- Perhitungan saldo dan urutan SQL sebelum pagination harus memakai urutan yang sama. Saldo Awal tetap titik awal; normalisasi tanggal dan provenance Excel dipertahankan.
- Cari posisi transaksi baru dalam hasil filter dan sorting aktif melalui operasi server yang sama aturan scope, filter, dan sort-nya dengan tabel; tidak boleh membocorkan data di luar scope. Jangan membaca seluruh halaman dari browser. Tangani data berubah antara pencarian dan fetch dengan pesan dan retry yang jelas.
- Jika terlihat, buka halaman terkait dan sorot baris hijau sage yang memudar; hormati reduced motion dan jangan ganggu posisi keyboard. Jika tersembunyi, berikan Lihat detail dan Tampilkan di tabel. Penyesuaian filter hanya berdasarkan tindakan eksplisit pengguna, dijelaskan, dan tidak melampaui batas scope. Untuk beberapa baris, target pertama yang benar-benar ditambahkan; jika semua skip/overwrite, jangan mengklaim transaksi baru.
- Gunakan tampilan, komponen, bahasa dan token DESIGN.md; dukung desktop, mobile, keyboard, dan screen reader.

## Langkah

1. Audit migrasi, commit manual, import/overwrite, comparator SQL dan JS, serta fixed scope. Putuskan urutan stabil dan concurrency sebelum mengubah schema. Uji kegagalan tanggal sama, multi-row dan operasi bersamaan; migrasi tidak mengubah tanggal atau provenance Excel.
2. Uji dan implementasikan commit response identitas baru serta update urutan: rollback, version conflict, audit, permission, dan pencampuran insert/skip/overwrite. Integrasikan juga impor setelah penambahan manual.
3. Uji dan implementasikan pencarian halaman target dalam seluruh sort/filter yang didukung, termasuk NULL/tie, tanggal turun, filter menyembunyikan target, dan fixed scope. Pastikan urutan identik dengan query tabel dan atomis pada snapshot baca.
4. Implementasikan alur hasil simpan, pesan, detail, penyesuaian filter atas persetujuan, navigasi halaman dan scroll setelah query terbaru benar-benar berisi ID; hindari placeholder/stale response. Sorot tanpa animasi bagi reduced motion. Pastikan alur form dari kedua entry point dan kesalahan jaringan tidak menggandakan simpan.
5. Uji regresi unit/integrasi server dan client, MySQL untuk urutan sebelum pagination/concurrency/scope, tes browser desktop/mobile untuk filter, banyak halaman, berbagai sorting, banyak baris, overwrite/skip, race dan reduced motion. Jalankan lint, build, dan syntax sesuai project; jelaskan batas pengujian. Jangan commit sampai diminta.
