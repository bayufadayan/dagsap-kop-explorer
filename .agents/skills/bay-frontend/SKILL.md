---
name: bay-frontend
description: Ikuti preferensi Bayu untuk struktur komponen React, pemisahan CSS, penempatan helper, dan konsistensi UI saat membuat atau mengubah kode frontend proyek ini.
---

# Bay Frontend

Terapkan aturan ini saat membuat atau mengubah kode frontend di `client/`. Ikuti juga aturan bersama dalam `AGENTS.md` di root repository.

## 1. Struktur Komponen React

- **Satu file hanya mendefinisikan satu React function component.** Jangan membuat component tambahan di file yang sama, termasuk component kecil yang hanya dipakai oleh component induk.
- Jika sebuah section memiliki card atau subcomponent tersendiri, pisahkan ke file masing-masing.
- Ikuti struktur proyek berbasis **feature** yang sudah ada. Jangan membuat struktur folder baru tanpa kebutuhan yang jelas.
- Utamakan modularitas yang masuk akal, bukan memecah semua hal secara berlebihan.

## 2. CSS Terpisah

- Styling custom ditulis pada **file CSS terpisah** dari file React component; jangan menyatukan CSS custom di file JSX.
- Untuk component yang memerlukan styling khusus, gunakan file CSS miliknya sendiri.
- Pengulangan beberapa aturan CSS masih dapat diterima jika membantu menjaga kemandirian styling tiap component.
- Bila elemen benar-benar reusable, pertimbangkan reusable component untuk mengurangi duplikasi.
- Bootstrap tetap menjadi fondasi UI aplikasi.

## 3. Hooks, Helper, Utils, dan Konstanta

- Gunakan React hooks untuk lifecycle dan state React; gunakan utility untuk fungsi JavaScript murni.
- **Jangan mendefinisikan helper function di top-level file React component**, sejajar dengan import dan `export default function`.
- **Jangan mendeklarasikan konstanta top-level** di file React component. Konstanta khusus component diletakkan di dalam component.
- Logika sederhana, pendek, dan hanya digunakan sekali sebaiknya ditulis langsung di tempat penggunaannya, bukan diekstrak menjadi helper.
- Jika helper benar-benar diperlukan karena kompleksitas atau penggunaan ulang dalam satu feature, tempatkan di file helper terpisah dalam feature terkait.
- Jika fungsi bersifat umum dan berguna lintas feature, tempatkan di `utils` umum, misalnya utilitas untuk membuat QR code.
- Jangan berlebihan memecah fungsi. Setiap helper harus punya manfaat yang jelas.

## 4. UI Design dan Layout

- Sebelum mengubah UI, baca `DESIGN.md` di root repository sebagai arahan visual proyek.
- Target visual: **clean, konsisten, dan memiliki identitas Aplikasi**; hindari tampilan generik atau *AI slop*.
- Pelajari UI Aplikasi yang sudah ada sebelum membuat UI baru. Jangan mengganti design language berdasarkan preferensi AI.
- Gunakan **Bootstrap sebagai fondasi**, dengan CSS khusus untuk karakter visual Aplikasi.
- Perhatikan proporsi ukuran: button, padding, margin, gap, font, card, modal, dan elemen lain. **Jangan otomatis membuat elemen terlalu besar atau lebar.**
- Pilih ukuran compact jika sesuai dengan pola desain yang ada; keputusan akhir mengikuti referensi kode dan UI Aplikasi.
- **Flexbox adalah pilihan utama** untuk menyusun layout agar mudah dibaca dan dipelihara.
- CSS Grid tetap boleh untuk kasus yang lebih tepat, misalnya kumpulan card dalam susunan kolom/baris.
- Responsive mobile harus dipikirkan secara khusus, bukan sekadar mengecilkan desktop.
- Jika pemilik proyek memberikan referensi atau skill UI/mobile tambahan untuk tugas tersebut, pelajari sebelum implementasi.

## 5. Integrasi dan Verifikasi

- Ikuti pola API client, pengelolaan state, dan penanganan error yang sudah dipakai frontend.
- Pertahankan kompatibilitas dengan kontrak backend dan pengecekan permission pada UI.
- Jalankan perintah npm dari `client/`, bukan root repository.
- Sesuaikan pemeriksaan dengan perubahan: `npm run test`, `npm run lint`, dan `npm run build`. Untuk perubahan interaksi atau layout, uji alur yang berubah serta tampilan responsifnya.
