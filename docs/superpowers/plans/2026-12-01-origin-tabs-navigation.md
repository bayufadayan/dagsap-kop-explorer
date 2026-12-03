# Navigasi Asal KOP Implementation Plan

**Goal:** Permudah navigasi daftar Asal KOP yang melampaui lebar layar.

**Architecture:** Pertahankan daftar dan filter yang ada; ukur overflow serta posisi scroll, tampilkan chevron di baris judul, dan pertahankan scroll horizontal.

**Tech Stack:** React, CSS, browser scroll API.

## Checklist

- [x] Tambahkan perhitungan batas scroll dan uji kondisinya.
- [x] Tambahkan chevron yang bisa diakses keyboard, scroll halus, dan scrollbar tipis.
- [x] Jalankan test, lint, build, dan periksa diff; tampilan tanpa overflow diperiksa di browser. Data yang tersedia hanya memiliki dua tab, sehingga interaksi chevron saat overflow belum diperiksa langsung di browser.
