# Desain: Import Divisi via Excel

**Status: disetujui**

## Tujuan

Pengelola dapat menambahkan banyak nama Divisi sekaligus lewat Excel satu kolom, tanpa mengubah data master yang sudah ada.

## Desain yang dipilih

- Tambahkan tombol **Import Excel** di halaman master **Divisi**.
- File berisi satu kolom nama dengan header `Nama Divisi` atau `department_name`. Nilai dipetakan ke nama master Divisi yang sudah ada di tabel `departments`.
- Alur memakai preview lalu commit. Preview menampilkan baris dan masalah validasi sebelum data disimpan.
- Nama kosong, terlalu panjang, duplikat di file, atau sudah terdaftar membuat seluruh file ditolak dengan pesan dan nomor baris. Nama dibandingkan dengan normalisasi master yang ada; import tidak memperbarui atau melewati duplikat secara diam-diam.
- Commit membuat Divisi baru saja dalam satu transaksi dan mencatat `master_revisions` seperti pembuatan master biasa. Commit memeriksa ulang duplikat agar perubahan setelah preview tidak menghasilkan data ganda.
- Gunakan permission `masters.manage` yang sudah ada. Batas file mengikuti pola import master saat ini, maksimal 1.000 baris data.

## Pendekatan

- **Dipilih — importer Divisi khusus:** satu kolom nama, ditempatkan di halaman Divisi, dengan preview dan commit. Ini menjaga data masuk ke master yang benar dan mengikuti pola import yang sudah digunakan.
- **Tidak dipilih — memakai importer Departemen:** Departemen adalah master berbeda dengan kolom FINA tambahan; importernya menulis ke tabel yang berbeda.
- **Tidak dipilih — simpan langsung tanpa preview:** lebih sedikit langkah, tetapi duplikat atau baris tidak valid baru terlihat setelah alur gagal.

## Batasan

- Hanya membuat data baru di master Divisi. Tidak memperbarui master lama, mengubah Departemen, mengubah transaksi, atau mengubah referensi PIC.
- Reset Divisi tetap memakai alur dan permission yang sudah ada.
- Tidak perlu migration database atau permission baru.

## Yang dibiarkan untuk implementasi

Implementasi mengikuti struktur feature master saat ini: parser Excel di frontend, endpoint preview/commit Divisi, validasi nama memakai aturan master yang ada, dan commit atomik dengan riwayat master.
