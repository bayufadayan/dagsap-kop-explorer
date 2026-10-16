# Aplikasi — Frontend Coding & UI Rules

> Dokumen awal berdasarkan preferensi coding dan UI. Akan diperbarui setelah meninjau kode asli Aplikasi serta skill Markdown terkait UI dan mobile layout.

## 1. Struktur Komponen React

- **Satu file hanya mendefinisikan satu React function component.** Jangan membuat component tambahan di file yang sama, termasuk component kecil yang hanya dipakai oleh component induk.
- Jika sebuah section memiliki card atau subcomponent tersendiri, pisahkan ke file masing-masing.
- Ikuti struktur proyek berbasis **feature** yang sudah ada. Jangan membuat struktur folder baru tanpa kebutuhan yang jelas.
- Utamakan modularitas yang masuk akal, bukan memecah semua hal secara berlebihan.

## 2. Formatting dan New Line

- Kode yang masih satu konteks atau saling berkaitan ditulis **rapat**, tanpa baris kosong yang tidak diperlukan.
- Gunakan satu baris kosong untuk memisahkan blok dengan tanggung jawab atau konteks berbeda.
- Jangan otomatis menambahkan baris kosong di antara setiap deklarasi variabel.
- Pada object data, termasuk object untuk response backend, **jangan sisipkan baris kosong antarproperti** hanya untuk membagi kelompok field.
- Detail spacing mengikuti pola nyata pada kode yang akan diberikan, bukan asumsi formatter AI.

## 3. CSS Terpisah

- Styling custom ditulis pada **file CSS terpisah** dari file React component; jangan menyatukan CSS custom di file JSX.
- Untuk component yang memerlukan styling khusus, gunakan file CSS miliknya sendiri.
- Pengulangan beberapa aturan CSS masih dapat diterima jika membantu menjaga kemandirian styling tiap component.
- Bila elemen benar-benar reusable, pertimbangkan reusable component untuk mengurangi duplikasi.
- Bootstrap tetap menjadi fondasi UI aplikasi.

## 4. Kode Junior-Friendly

- Prioritaskan kode yang mudah dibaca, dipahami, dan dipelihara.
- Hindari shortcut JavaScript, one-liner rumit, dan sintaks padat yang mengurangi keterbacaan.
- Jangan membuat abstraksi, layer, atau pola arsitektur hanya demi terlihat lebih canggih.
- Pilih implementasi sederhana selama jelas dan sesuai kebutuhan.

## 5. Helper, Utils, dan Konstanta

- **Jangan mendefinisikan helper function di top-level file React component**, sejajar dengan import dan `export default function`.
- **Jangan mendeklarasikan konstanta top-level** di file React component. Konstanta khusus component diletakkan di dalam component.
- Logika sederhana, pendek, dan hanya digunakan sekali sebaiknya ditulis langsung di tempat penggunaannya, bukan diekstrak menjadi helper.
- Jika helper benar-benar diperlukan karena kompleksitas atau penggunaan ulang dalam satu feature, tempatkan di file helper terpisah dalam feature terkait.
- Jika fungsi bersifat umum dan berguna lintas feature, tempatkan di `utils` umum, misalnya utilitas untuk membuat QR code.
- Jangan berlebihan memecah fungsi. Setiap helper harus punya manfaat yang jelas.

## 6. UI Design dan Layout

- Target visual: **clean, konsisten, dan memiliki identitas Aplikasi**; hindari tampilan generik atau *AI slop*.
- Pelajari UI Aplikasi yang sudah ada sebelum membuat UI baru. Jangan mengganti design language berdasarkan preferensi AI.
- Gunakan **Bootstrap sebagai fondasi**, dengan CSS khusus untuk karakter visual Aplikasi.
- Perhatikan proporsi ukuran: button, padding, margin, gap, font, card, modal, dan elemen lain. **Jangan otomatis membuat elemen terlalu besar atau lebar.**
- Pilih ukuran compact jika sesuai dengan pola desain yang ada; keputusan akhir mengikuti referensi kode dan UI Aplikasi.
- **Flexbox adalah pilihan utama** untuk menyusun layout agar mudah dibaca dan dipelihara.
- CSS Grid tetap boleh untuk kasus yang lebih tepat, misalnya kumpulan card dalam susunan kolom/baris.
- Responsive mobile harus dipikirkan secara khusus, bukan sekadar mengecilkan desktop.
- Pelajari skill Markdown UI dan mobile layout yang akan diberikan sebelum implementasi.

## 7. Cara Berkolaborasi

- **Ikuti coding style pemilik proyek**, bukan memaksakan style bawaan AI.
- Saat kode diberikan untuk dipelajari, **jangan langsung refactor atau redesign** tanpa permintaan.
- Ketika diminta mengubah satu bagian, fokus pada cakupan tersebut; jangan mengubah bagian lain tanpa alasan dan persetujuan.
- Bila ada usulan pendekatan berbeda, jelaskan alasan dan trade-off secara singkat sebelum menerapkannya.
- Jadikan kode dan UI Aplikasi yang sudah ada sebagai referensi utama untuk detail yang belum dijelaskan dalam dokumen ini.

---

**Status:** Draft v1 — menunggu review, contoh kode Aplikasi, dan skill UI/mobile.
