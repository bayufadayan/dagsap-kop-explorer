# Input nominal dan Saldo Excel

Tanggal batch: 11 November 2026

## Perubahan

- Nilai transaksi disimpan di state sebagai angka mentah tanpa titik ribuan. Tampilan input memformat nilai itu saat dirender, jadi `48000` tampil `48.000` tanpa mengubah nilai yang dikirim.
- Menghapus digit di akhir juga mengubah nilai dengan benar: `48.000` menjadi nilai mentah `4800` dan tampil `4.800`. Kursor tetap mengikuti digit saat titik ribuan berubah.
- Debet, Kredit, dan Saldo Excel pada form Tambah transaksi manual memakai pemformatan yang sama. Saldo Excel opsional, divalidasi server, dan disimpan ke laporan.
- Kolom Saldo Excel pada baris tambahan manual di preview Excel juga memakai format yang sama.
- Tidak ada migrasi database atau dependency baru.

## File utama

- `client/src/features/explorer/helper/explorerFormat.js` — pemisahan parsing nilai input dan format tampilan Rupiah.
- `client/src/features/explorer/components/ExplorerManualEntry.jsx` — nilai mentah, tampilan nominal, dan kolom Saldo Excel.
- `client/src/features/imports/components/ImportManualRows.jsx` — format Debet, Kredit, dan Saldo Excel pada baris preview.
- `server/src/features/explorer/transactionCreate.validation.js` — menerima field Saldo Excel.
- `server/src/features/explorer/transactionCreate.service.js` — validasi per kolom dan penyimpanan Saldo Excel.
- `client/tests/explorerFormat.test.js` dan `server/tests/transactionCreateContract.test.js` — regresi mengetik, menghapus digit, dan parsing saldo.

## Panduan integrasi

Patch ini berisi seluruh perubahan fitur manual yang masih ada di workspace, termasuk batch sebelumnya. Terapkan pada checkout bersih dari commit yang sama:

```powershell
git apply --check docs/20261111135901-input-rupiah-dan-saldo-excel.patch
git apply docs/20261111135901-input-rupiah-dan-saldo-excel.patch
```

ZIP mempertahankan path repo untuk source dan dokumen yang berubah/ditambahkan. Jika patch tidak cocok karena source telah berubah, tinjau lalu salin file ZIP ke path yang sama. Sebagai fallback untuk fungsi formatter lama, ganti tiga fungsi di `client/src/features/explorer/helper/explorerFormat.js` dengan kode lengkap berikut.

```js
export function parseMoneyInput(value) {
  const source = String(value ?? "").replace(/[^\d.,-]/g, "");
  const negative = source.startsWith("-");
  const text = source.replace(/-/g, "");
  const commaIndex = text.lastIndexOf(",");
  const integerText = commaIndex >= 0 ? text.slice(0, commaIndex) : text;
  let integer = integerText.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  let fraction = commaIndex >= 0 ? text.slice(commaIndex + 1).replace(/\D/g, "") : "";
  if (commaIndex >= 0 && !integer) integer = "0";
  if (fraction.length > 2 && /^0*$/.test(fraction.slice(2))) fraction = fraction.slice(0, 2);
  else if (fraction.length === 3) fraction = `${fraction}0`;
  return `${negative ? "-" : ""}${integer}${commaIndex >= 0 ? `.${fraction}` : ""}`;
}

export function formatMoneyInput(value) {
  const source = String(value ?? "").replace(/[^\d.-]/g, "");
  const negative = source.startsWith("-");
  const text = source.replace(/-/g, "");
  const decimalIndex = text.indexOf(".");
  const hasDecimal = decimalIndex >= 0;
  const integerText = hasDecimal ? text.slice(0, decimalIndex) : text;
  const fraction = hasDecimal ? text.slice(decimalIndex + 1).replace(/\D/g, "") : "";
  const integer = integerText.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  const groupedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}${groupedInteger}${hasDecimal ? `,${fraction}` : ""}`;
}

export function getMoneyInputCaretPosition(value, selectionStart, formattedValue) {
  if (selectionStart === null || selectionStart === undefined) return formattedValue.length;
  const text = String(value);
  const commaIndex = text.lastIndexOf(",");
  if (commaIndex >= 0 && selectionStart > commaIndex) {
    const fractionDigits = text.slice(commaIndex + 1, selectionStart).replace(/\D/g, "").length;
    const formattedCommaIndex = formattedValue.lastIndexOf(",");
    if (formattedCommaIndex >= 0) {
      return Math.min(formattedValue.length, formattedCommaIndex + 1 + fractionDigits);
    }
  }

  const digitCount = text.slice(0, selectionStart).replace(/\D/g, "").length;
  if (digitCount === 0) return text.slice(0, selectionStart).startsWith("-") ? 1 : 0;

  let seenDigits = 0;
  for (let index = 0; index < formattedValue.length; index++) {
    if (/\d/.test(formattedValue[index])) seenDigits++;
    if (seenDigits === digitCount) return index + 1;
  }
  return formattedValue.length;
}
```

Pada form input, simpan `parseMoneyInput(event.target.value)` ke state dan tampilkan `formatMoneyInput(row[field])`. Pada form manual, field saldo memakai nama `reported_balance`. Perubahan server sudah tercakup penuh dalam patch.

## Verifikasi

- Client: 45 tes lulus; ESLint lulus; build Vite lulus.
- Server: 115 tes lulus; ESLint lulus; pemeriksaan sintaks 117 file lulus.
- `git diff --check` lulus.
- Build menampilkan peringatan ukuran bundle ExcelJS di atas 500 kB, tetapi selesai tanpa error.
