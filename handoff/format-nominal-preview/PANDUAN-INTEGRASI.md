# Panduan integrasi manual

Perubahan sudah diterapkan pada `client/src/features/imports/components/ImportInspectorModal.jsx`.

## Perubahan

Preview hasil impor memakai formatter nominal yang sudah ada di `client/src/features/explorer/helper/explorerFormat.js` untuk sel Debet dan Kredit. Contoh `1000000.00` tampil sebagai `Rp1.000.000`; nilai dengan sen tetap menampilkan sen, dan nilai kosong tampil sebagai tanda `-`.

## Fallback untuk file lama

Tambahkan import berikut pada `ImportInspectorModal.jsx`:

```jsx
import { formatMoney } from "../../explorer/helper/explorerFormat";
```

Ganti isi `<tbody>` preview dengan bagian berikut:

```jsx
<tbody>
  {previews.map((row) => (
    <tr key={row.row_number}>
      <td>{row.row_number}</td>
      <td>{row.transaction_date || "-"}</td>
      <td>{row.pic_name || "-"}</td>
      <td>{row.account_code || "-"}</td>
      <td className="kop-import-description">{row.description}</td>
      <td>{formatMoney(row.debit)}</td>
      <td>{formatMoney(row.credit)}</td>
      <td>{row.period || "-"}</td>
      <td>
        {row.issues.length ? (
          <span className="text-danger" title={row.issues.join("; ")}>
            <AlertTriangle size={15} /> {row.issues[0]}
          </span>
        ) : (
          <span className="text-success">
            <CheckCircle2 size={15} /> OK
          </span>
        )}
      </td>
    </tr>
  ))}
</tbody>
```

ZIP berisi satu file yang diubah saja. File `.diff` dan `.patch` berisi perubahan yang sama dalam format unified diff.
