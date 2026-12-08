# Stabilkan Scroll Header Implementation Plan

> **For agentic workers:** Execute the task inline with TDD and verification.

**Goal:** Header tabel tidak berganti sendiri berulang kali saat halaman pendek.
**Architecture:** Saat header tabel ringkas, pertahankan tinggi minimum kanvas sedikit melebihi batas scroll 24px; ini hanya menambah ruang ketika konten tidak cukup tinggi. Pertahankan logika dan kontrol header yang ada.
**Tech Stack:** React, CSS, Node tests.
**Spec:** docs/superpowers/specs/2026-12-07-header-scroll-stabil-design.md

## Task: Stabilkan tinggi halaman
- [ ] Tambahkan pemeriksaan regresi untuk ruang minimum halaman saat header ringkas.
- [ ] Pastikan pemeriksaan gagal sebelum perubahan.
- [ ] Tambahkan aturan CSS terbatas pada workspace yang memiliki header tabel ringkas.
- [ ] Jalankan tes frontend, lint, build, dan pemeriksaan browser jika aplikasi lokal tersedia.
- [ ] Periksa scroll pendek/panjang, tombol manual, viewport kecil, dan reduced motion jika browser memungkinkan.
