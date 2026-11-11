# Perbaikan validasi transaksi manual dan format Rupiah

Tanggal batch: 11 November 2026

## Perubahan

- Tabel input tetap terlihat setelah validasi server. Baris dapat diperbaiki di tempat yang sama tanpa kembali ke awal form.
- Kesalahan server ditautkan ke kolom yang perlu dibetulkan; aksi **Perbaiki baris** memfokuskan kolom tersebut. Baris invalid juga dapat dilewati secara eksplisit.
- Keputusan tiap baris dan alasan timpa tetap terlihat di review. Tombol simpan menampilkan jumlah transaksi yang akan disimpan, dan pesan di dekat aksi menjelaskan apa yang masih menghalangi simpan.
- Usulan akun, departemen, dan PIC hanya ditampilkan untuk baris yang dipilih untuk disimpan. Master baru dibuat bersama transaksi saat simpan, tetap dengan izin `masters.manage`; master nonaktif masih diarahkan ke Kelola master.
- Nominal mengikuti penulisan Rupiah Indonesia: titik untuk ribuan, koma untuk desimal, maksimal dua digit desimal. Nol tambahan di belakang dinormalisasi tanpa mengubah nilai, misalnya `1,0000` menjadi `1,00`. Digit desimal nonnol yang berlebih tetap ditandai invalid, tidak dibulatkan.
- Tidak ada perubahan skema database atau dependency.

## File utama

- `client/src/features/explorer/components/ExplorerManualEntry.jsx` dan CSS-nya — tabel input yang tetap tersedia, pesan per kolom, fokus perbaikan, dan langkah simpan.
- `client/src/features/explorer/components/ExplorerManualEntryReview.jsx` dan CSS-nya — keputusan per baris, opsi lewati, serta ringkasan master yang akan dibuat.
- `client/src/features/explorer/helper/explorerFormat.js` — format input Rupiah dan penanganan nol desimal di belakang.
- `server/src/features/explorer/transactionCreate.service.js` — hasil validasi per kolom dan ringkasan master yang dibuat.
- `client/src/features/explorer/components/ExplorerTable.jsx` — ringkasan hasil setelah transaksi disimpan.
- `client/tests/explorerFormat.test.js` dan `server/tests/transactionCreateContract.test.js` — kontrak formatter dan review.

## Panduan integrasi

Patch ini mengambil seluruh perubahan fitur transaksi manual yang masih berada di workspace, termasuk perubahan dari batch sebelumnya. Terapkan pada checkout bersih dari commit yang sama:

```powershell
git apply --check docs/20261111131904-validasi-manual-ux-dan-format-rupiah.patch
git apply docs/20261111131904-validasi-manual-ux-dan-format-rupiah.patch
```

ZIP berisi file source dan dokumentasi yang ditambahkan/diubah dengan path repo dipertahankan. Jika patch tidak cocok karena source sudah berubah, salin file source dalam ZIP ke path yang sama setelah meninjau perbedaannya. File komponen transaksi manual adalah file baru; file lama diubah lewat patch lengkap.

Fallback untuk formatter nominal pada `client/src/features/explorer/helper/explorerFormat.js`: ganti tiga fungsi terkait dengan implementasi lengkap berikut.

```js
function getMoneyInputParts(value) {
  const source = String(value ?? "").replace(/[^\d.,-]/g, "");
  const negative = source.startsWith("-");
  const text = source.replace(/-/g, "");
  const lastDot = text.lastIndexOf(".");
  const lastComma = text.lastIndexOf(",");
  const decimalIndex = Math.max(lastDot, lastComma);
  const decimalSeparator = decimalIndex >= 0 ? text[decimalIndex] : "";
  let fraction = decimalIndex >= 0 ? text.slice(decimalIndex + 1).replace(/\D/g, "") : "";
  const hasBothSeparators = lastDot >= 0 && lastComma >= 0;
  const hasDecimal =
    decimalIndex >= 0 &&
    (hasBothSeparators ||
      (fraction.length > 0 && (fraction.length <= 2 || fraction.length > 3)) ||
      (fraction.length === 0 && decimalSeparator === ","));
  if (hasDecimal && fraction.length > 2 && /^0*$/.test(fraction.slice(2))) {
    fraction = fraction.slice(0, 2);
  }
  const integerText = hasDecimal ? text.slice(0, decimalIndex) : text;
  let integer = integerText.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (!integer && hasDecimal) integer = "0";

  return {
    negative,
    integer,
    fraction: hasDecimal ? fraction : "",
    decimalIndex: hasDecimal ? decimalIndex : -1,
  };
}

export function formatMoneyInput(value) {
  const { negative, integer, fraction, decimalIndex } = getMoneyInputParts(value);
  const groupedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}${groupedInteger}${decimalIndex >= 0 ? `,${fraction}` : ""}`;
}

export function getMoneyInputCaretPosition(value, selectionStart, formattedValue) {
  if (selectionStart === null || selectionStart === undefined) return formattedValue.length;
  const { decimalIndex } = getMoneyInputParts(value);
  if (decimalIndex >= 0 && selectionStart > decimalIndex) {
    const fractionDigits = String(value)
      .slice(decimalIndex + 1, selectionStart)
      .replace(/\D/g, "").length;
    const commaIndex = formattedValue.indexOf(",");
    if (commaIndex >= 0) return commaIndex + 1 + fractionDigits;
  }

  const digitCount = String(value).slice(0, selectionStart).replace(/\D/g, "").length;
  if (digitCount === 0) return String(value).slice(0, selectionStart).startsWith("-") ? 1 : 0;

  let seenDigits = 0;
  for (let index = 0; index < formattedValue.length; index++) {
    if (/\d/.test(formattedValue[index])) seenDigits++;
    if (seenDigits === digitCount) return index + 1;
  }
  return formattedValue.length;
}
```

## Verifikasi

- Client: 43 tes lulus; ESLint lulus; build Vite lulus dengan `--configLoader runner`.
- Server: 115 tes lulus; ESLint lulus; pemeriksaan sintaks 117 file lulus.
- `git diff --check` lulus.
- Build Vite menampilkan peringatan ukuran chunk ExcelJS di atas 500 kB; build tetap berhasil.
