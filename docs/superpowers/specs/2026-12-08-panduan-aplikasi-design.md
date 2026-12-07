# Desain panduan aplikasi

## Tujuan

Membantu pengguna mengenal bagian utama aplikasi dan melakukan import Excel melalui panduan di floating toolbar, dengan tampilan light mengikuti identitas aplikasi.

## Pilihan pendekatan

- Dipilih: Driver.js, dengan kemajuan panduan import berdasarkan kondisi aplikasi dan hasil proses. Pengguna melakukan tindakan sendiri, dan guide tidak maju hanya karena tombol ditekan saat proses gagal.
- Alternatif: lanjut berdasarkan klik saja. Lebih sederhana, tetapi dapat memberi petunjuk berikutnya meski validasi atau proses penyimpanan gagal.

## Tampilan dan perilaku

- Tambahkan tombol **Panduan** pada floating toolbar. Menu berisi **Take a tour** di bagian atas dan **Panduan Import Excel** di bawahnya.
- **Take a tour** menjelaskan bagian utama layar secara singkat dengan tombol Next, kembali, dan tutup. Tampilkan hanya bagian yang tersedia sesuai kondisi layar dan permission pengguna.
- **Panduan Import Excel** interaktif: pengguna membuka import, memilih file, memeriksa Asal KOP, periode, sheet, header dan mapping, menjalankan Validasi Data, memeriksa hasil, membuka Review & Commit, lalu mengonfirmasi penyimpanan sendiri. Guide menunggu keadaan yang relevan dan menunjukkan transaksi setelah import berhasil disimpan.
- Perhatikan kondisi file yang berbeda, validasi gagal, keputusan per baris, dan proses yang memerlukan waktu; guide tidak menganggap klik sebagai keberhasilan. Pengguna dapat keluar kapan saja tanpa membatalkan proses import secara otomatis.
- Gunakan file dan data pilihan pengguna. Guide tidak membuat transaksi contoh, memilih keputusan review, atau menyimpan import secara otomatis. Ikuti permission dan konfirmasi aplikasi yang berlaku.
- Panduan import hanya tersedia untuk pengguna yang dapat melakukan import. Sesuaikan target dengan kondisi halaman dan tampilkan petunjuk yang jelas bila target tidak tersedia.

## Implementasi dan verifikasi

- Gunakan Driver.js pada frontend dan integrasikan dengan state React import yang sudah ada; tidak memerlukan perubahan skema database untuk menyimpan progres.
- Verifikasi tour dan guide di desktop dan mobile, termasuk izin terbatas, file tidak valid, validasi gagal, review yang perlu tindakan, menutup guide, dan penyimpanan berhasil. Pastikan pengujian import menggunakan database dan file percobaan, bukan data produksi.
