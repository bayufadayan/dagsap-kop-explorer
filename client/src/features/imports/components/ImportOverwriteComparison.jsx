import "./ImportOverwriteComparison.css";

import { formatMoney } from "../../explorer/helper/explorerFormat";

export default function ImportOverwriteComparison({ item }) {
  const before = item.comparison;
  const after = item.data || {};
  if (!before)
    return (
      <p className="small text-danger mb-0">
        Pembanding versi review tidak tersedia. Validasi ulang file sebelum overwrite.
      </p>
    );
  const fields = [
    ["Tanggal", before.transaction_date, after.transaction_date],
    ["Keterangan", before.description, after.description],
    ["Periode", before.period, after.period],
    ["Debit", before.debit, after.debit, true],
    ["Kredit", before.credit, after.credit, true],
    ["Saldo", before.reported_balance, after.reported_balance, true],
    ["Kode akun", before.account_code_snapshot, after.account_code],
    ["Divisi", before.department_name_snapshot, after.department_name],
    ["PIC", before.pic_name, after.pic_name],
    ["Referensi", before.reference_no, after.reference_no],
    ["Departemen", before.depo_cabang, after.depo_cabang],
  ];
  return (
    <details className="kop-overwrite-comparison">
      <summary>Bandingkan data tersimpan dengan Excel</summary>
      <p className="small">
        Transaksi {before.id} · Versi {before.version} · Asal KOP {before.asal_kop} · Laporan{" "}
        {before.report_id}
      </p>
      <div
        className="kop-overwrite-scroll"
        tabIndex={0}
        role="region"
        aria-label={`Perbandingan baris ${item.row_number}`}
      >
        <table className="table table-sm">
          <caption>Nilai yang berubah ditandai “Berubah”.</caption>
          <thead>
            <tr>
              <th>Kolom</th>
              <th>Data tersimpan</th>
              <th>Data Excel</th>
            </tr>
          </thead>
          <tbody>
            {fields.map(([label, oldValue, newValue, money]) => {
              const oldText =
                oldValue == null || oldValue === ""
                  ? "-"
                  : money
                    ? formatMoney(oldValue)
                    : String(oldValue);
              const newText =
                newValue == null || newValue === ""
                  ? "-"
                  : money
                    ? formatMoney(newValue)
                    : String(newValue);
              const changed = oldText !== newText;
              return (
                <tr key={label} className={changed ? "kop-overwrite-changed" : undefined}>
                  <th scope="row">
                    {label}
                    {changed && <small>Berubah</small>}
                  </th>
                  <td>{oldText}</td>
                  <td>{newText}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}
