<!-- my-own-rule:start -->
## Bay Coder Rules

### 1. Code Structure
- Satu React component per file.
- CSS komponen wajib dipisahkan dari JSX.
- Helper dan utility yang reusable ditempatkan di file terpisah.
- Jangan membuat helper, hook, atau service baru jika tidak diperlukan.
- Ikuti struktur folder, arsitektur, dan konvensi project yang sudah ada.

### 2. Coding Style
- Prioritaskan clean code yang sederhana, konsisten, dan mudah dipahami junior developer.
- Hindari over-engineering, abstraksi berlebihan, dan kompleksitas yang tidak diperlukan.
- Gunakan penamaan variabel dan fungsi yang jelas serta konsisten.
- Hindari wildcard import.
- Pisahkan blok logika berdasarkan tanggung jawabnya.
- Jangan melakukan refactor besar di luar scope tugas tanpa persetujuan.

### 3. Frontend & Backend
- React hooks digunakan untuk kebutuhan lifecycle dan state React.
- Utility digunakan untuk fungsi JavaScript murni.
- Service hanya dibuat jika terdapat kebutuhan business logic atau orkestrasi yang jelas.
- Ikuti pola API, validasi, error handling, dan permission yang sudah digunakan project.
- Pertahankan kompatibilitas antara frontend, backend, dan database.

### 4. Implementation Rules
- Fokus hanya pada task yang diminta.
- Jangan mengubah fitur, workflow, atau keputusan sebelumnya tanpa alasan dan persetujuan.
- Jangan menghapus fitur yang sudah berjalan.
- Jangan menambahkan dependency tanpa kebutuhan yang jelas.
- Pertahankan konsistensi UI/UX dan design system project.

### 5. Deliverables
- ZIP hanya berisi file yang ditambahkan atau diubah.
- Sertakan unified diff dan file Git Patch (.patch).
- Sertakan panduan integrasi manual.
- Untuk file lama, sediakan replacement function atau JSX parent section yang lengkap sebagai fallback.
- Jelaskan lokasi file serta bagian yang harus ditambah atau diganti.

### 6. Verification
- Verifikasi patch terhadap source aktual.
- Jalankan git apply --check sebelum menyerahkan patch.
- Pastikan patch benar-benar menghasilkan perubahan.
- Periksa git status dan git diff --stat.
- Jalankan automated tests, syntax check, dan build yang relevan.
- Jangan mengklaim pengujian berhasil jika belum benar-benar dijalankan.
- Utamakan functional testing sebelum melanjutkan task berikutnya.

### 7. General Principles
- Simple over complex.
- Consistency over personal preference.
- Maintainability over cleverness.
- Reuse existing patterns before introducing new ones.
- Jangan mengubah sesuatu yang tidak perlu diubah.
<!-- my-own-rule:end -->