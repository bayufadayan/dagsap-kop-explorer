# Perbaikan presisi nominal Excel

Tanggal pengerjaan: 2026-11-12

## Perubahan

Parser angka numerik di preview frontend dan validasi backend kini membulatkan sisa presisi floating-point yang sangat kecil ke dua desimal. Pengecekan toleransi dibatasi hingga `0.000001`; selisih yang lebih besar tetap ditolak. Parsing nominal berbentuk teks, separator koma/titik, pesan validasi, dan workbook sumber tidak diubah.

## File yang diubah

- `client/src/features/imports/helper/excelInspector.js`
- `server/src/features/imports/imports.parser.js`

## Panduan integrasi manual

Untuk source lama, ganti fungsi `parseAmount` di kedua lokasi dengan versi lengkap berikut. Kedua parser harus memakai aturan yang sama pada cabang `number`.

### `client/src/features/imports/helper/excelInspector.js`

```js
export function parseAmount(value) {
  if (value === null || value === undefined || (typeof value === "string" && !value.trim()))
    return "0.00";
  if (typeof value === "object") {
    if (value.result === undefined || value.result === null) return null;
    value = value.result;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value) || Math.abs(value) >= Number.MAX_SAFE_INTEGER) return null;
    const rounded = Number(value.toFixed(2));
    const tolerance = Math.min(Number.EPSILON * Math.max(1, Math.abs(value)) * 2, 0.000001);
    if (Math.abs(value - rounded) > tolerance) return null;
    return rounded.toFixed(2);
  }
  let input = String(value)
    .trim()
    .replace(/^(?:Rp\.?\s*)/i, "")
    .replace(/\s/g, "");
  if (/^\(.*\)$/.test(input)) input = `-${input.slice(1, -1)}`;
  if (!/^-?[\d.,]+$/.test(input)) return null;
  const negative = input.startsWith("-");
  input = input.replace("-", "");
  const dot = input.lastIndexOf(".");
  const comma = input.lastIndexOf(",");
  let decimal = "";
  let integer = input;
  if (dot >= 0 && comma >= 0) {
    const separator = Math.max(dot, comma);
    decimal = input.slice(separator + 1);
    integer = input.slice(0, separator).replace(/[.,]/g, "");
  } else if (comma >= 0 || dot >= 0) {
    const separator = Math.max(dot, comma);
    const suffix = input.slice(separator + 1);
    if (suffix.length === 1 || suffix.length === 2) {
      decimal = suffix;
      integer = input.slice(0, separator).replace(/[.,]/g, "");
    } else if (suffix.length === 3 && !/[.,]/.test(suffix)) {
      integer = input.replace(/[.,]/g, "");
    } else return null;
  }
  if (!/^\d+$/.test(integer) || (decimal && !/^\d{1,2}$/.test(decimal))) return null;
  integer = integer.replace(/^0+(?=\d)/, "");
  if (integer.length > 16) return null;
  return `${negative ? "-" : ""}${integer}.${decimal.padEnd(2, "0")}`;
}
```

### `server/src/features/imports/imports.parser.js`

```js
export function parseAmount(value) {
  if (value === null || value === undefined || (typeof value === 'string' && !value.trim()))
    return '0.00';
  if (typeof value === 'object') {
    if (value.result === undefined || value.result === null) return null;
    value = value.result;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || Math.abs(value) >= Number.MAX_SAFE_INTEGER) return null;
    const rounded = Number(value.toFixed(2));
    const tolerance = Math.min(Number.EPSILON * Math.max(1, Math.abs(value)) * 2, 0.000001);
    if (Math.abs(value - rounded) > tolerance) return null;
    return rounded.toFixed(2);
  }
  let text = String(value)
    .trim()
    .replace(/^Rp\.?\s*/i, '')
    .replace(/\s/g, '');
  if (/^\(.*\)$/.test(text)) text = `-${text.slice(1, -1)}`;
  if (!/^-?[\d.,]+$/.test(text)) return null;
  const negative = text.startsWith('-');
  text = text.replace('-', '');
  const dot = text.lastIndexOf('.');
  const comma = text.lastIndexOf(',');
  let decimal = '';
  let whole = text;
  if (dot >= 0 && comma >= 0) {
    const split = Math.max(dot, comma);
    decimal = text.slice(split + 1);
    whole = text.slice(0, split).replace(/[.,]/g, '');
  } else if (comma >= 0 || dot >= 0) {
    const split = Math.max(dot, comma);
    const suffix = text.slice(split + 1);
    if (suffix.length <= 2 && suffix.length >= 1) {
      decimal = suffix;
      whole = text.slice(0, split).replace(/[.,]/g, '');
    } else if (suffix.length === 3) whole = text.replace(/[.,]/g, '');
    else return null;
  }
  if (!/^\d+$/.test(whole) || (decimal && !/^\d{1,2}$/.test(decimal))) return null;
  whole = whole.replace(/^0+(?=\d)/, '');
  if (whole.length > 16) return null;
  return `${negative ? '-' : ''}${whole}.${decimal.padEnd(2, '0')}`;
}
```

## Verifikasi

- Tidak mengubah schema atau database.
- Tidak mengubah file Excel sumber.
- Tidak menjalankan automated tests sesuai arahan pengguna.
- Patch dicek dengan `git apply --check` terhadap source sebelum perubahan.


