# Rancangan singkat: modal tambah transaksi

**Status:** disetujui; arah visual diperbarui setelah tinjauan screenshot pengguna, 2026-12-01.

## Tujuan

Modal tambah transaksi terasa lebih ringkas dan membantu staf operasional fokus mengisi data. Sumber gangguan yang terlihat sekarang adalah petunjuk panjang di atas form, kontrol periode nonaktif saat mode sisip, dan tombol hapus nonaktif ketika hanya ada satu baris.

## Cakupan

- Pertahankan semua 13 field, urutan validasi, review sebelum simpan, aturan akses, API, dan perilaku sisip.
- Hapus paragraf petunjuk dari atas form. Tandai PIC dan Saldo Excel sebagai opsional di labelnya; TransactionMasterSelect memberi tahu saat master baru dipilih.
- Saat menambah manual, pertahankan pemilih tahun dan bulan. Saat menyisipkan transaksi, tampilkan periodenya sebagai konteks ringkas, bukan dua kontrol nonaktif.
- Sembunyikan aksi hapus selama baris hanya satu; tampilkan lagi ketika beberapa baris dapat dihapus.
- Kelompokkan field menjadi Rincian transaksi, Nominal, dan Data pendukung. Pada desktop gunakan tiga kolom untuk rincian dan dua kolom untuk data pendukung; nominal memakai aksen sage. Pada layar sempit gunakan satu kolom.
- Pisahkan area scroll isi form dari footer aksi yang menetap agar tombol tidak menindih field.
- Pertahankan fokus keyboard, label, error validasi, dan aksesibilitas modal.

## Bukan tujuan

- Menyembunyikan field di bagian lipat, menambah langkah form, atau mengubah struktur data dan proses validasi/simpan.
- Mengubah identitas visual di luar modal ini.

## Pendekatan

- **A dipilih:** semua field tetap terlihat; ringkas teks dan konteks periode, lalu rapikan susunan form. Ini mengurangi gangguan tanpa membuat data lebih sulit ditemukan.
- **B dipertimbangkan:** memindahkan field yang jarang diisi ke bagian “Detail tambahan”. Ini menghemat ruang, tetapi membuat field kurang terlihat dan menambah aksi untuk menemukannya.

## Arah visual

- Warna mengikuti token KOP yang sudah ada: ink `#17211c`, ink lembut `#425149`, muted `#68776f`, hijau aksi `#0e8248`, paper `#ffffff`, garis `#d9e0da`.
- Manrope tetap menjadi font antarmuka; Bootstrap tetap menjadi fondasi kontrol.
- Judul dan periode laporan berada pada satu header dengan kontrol periode di sisi kanan. Isi form memakai section datar dengan garis tipis, bukan tumpukan card.
- Nominal menjadi fokus visual lewat permukaan sage dan garis hijau tipis; tombol validasi/simpan tetap menjadi satu-satunya aksi hijau solid.
- Gunakan label ringkas dan opsional di dekat field; hindari petunjuk panjang dan teks dekoratif.

## Yang tersisa untuk implementasi

Ubah markup modal dan CSS lokalnya saja. Jangan mengubah endpoint atau helper transaksi. Verifikasi tampilan desktop/mobile, alur tambah dan sisip, review validasi, lint, serta build.
