import "./ExplorerManualEntryReview.css";

import { ExternalLink } from "lucide-react";

import { formatDate, formatMoney, formatMoneyInput } from "../helper/explorerFormat";

const STATUS_LABELS = {
  new: "Baru",
  exact_duplicate: "Duplikat sama",
  historical_match: "Cocok dengan riwayat",
  period_candidate: "Kandidat perubahan periode",
  amount_candidate: "Kandidat perubahan nominal",
  ambiguous: "Perlu keputusan",
  invalid: "Perlu diperbaiki",
};

function getChoices(row, canOverwrite, insertionMode) {
  if (row.status === "new") {
    return [
      ["insert", "Simpan transaksi baru"],
      ["skip", "Lewati baris"],
    ];
  }
  if (["exact_duplicate", "historical_match", "ambiguous"].includes(row.status)) {
    if (row.status === "ambiguous") {
      return [
        ["pending", "Pilih keputusan"],
        ["skip", "Lewati"],
        ["insert_as_new", "Simpan sebagai transaksi baru"],
      ];
    }
    return [
      ["skip", "Lewati baris"],
      ["insert_as_new", "Simpan sebagai transaksi baru"],
    ];
  }
  if (["amount_candidate", "period_candidate"].includes(row.status)) {
    return [
      ["skip", "Pertahankan transaksi database"],
      ...(insertionMode ? [["insert_as_new", "Simpan sebagai transaksi baru"]] : []),
      ...(canOverwrite ? [["overwrite", "Timpa transaksi database"]] : []),
    ];
  }
  return [["skip", "Lewati baris"]];
}

export default function ExplorerManualEntryReview({
  rows,
  inputRows,
  decisions,
  reasons,
  canManageMasters,
  canOverwrite,
  insertionMode,
  busy,
  masterProposals,
  onDecision,
  onReason,
  onEditRow,
  onManageMasters,
}) {
  const masterGroups = [
    { type: "departments", title: "Divisi", records: masterProposals?.departments || [] },
    { type: "accounts", title: "Akun", records: masterProposals?.accounts || [] },
    { type: "pics", title: "PIC", records: masterProposals?.pics || [] },
    { type: "branches", title: "Departemen", records: masterProposals?.branches || [] },
  ];
  const hasMasterProposals = masterGroups.some((group) => group.records.length > 0);
  const invalidCount = rows.filter(
    (row) => row.status === "invalid" && decisions[row.row_number] !== "skip",
  ).length;

  return (
    <section className="explorer-manual-review" aria-labelledby="explorer-manual-review-heading">
      <div className="explorer-manual-review-heading">
        <div>
          <h3 id="explorer-manual-review-heading">Hasil validasi server</h3>
          <p>
            {invalidCount
              ? `${invalidCount} baris perlu diperbaiki atau dilewati sebelum menyimpan.`
              : "Periksa keputusan setiap baris sebelum menyimpan."}
          </p>
        </div>
        <span aria-live="polite">{rows.length} baris diperiksa</span>
      </div>
      <div className="explorer-manual-review-scroll">
        <table className="explorer-manual-review-table">
          <thead>
            <tr>
              <th scope="col">Baris</th>
              <th scope="col">Status dan hasil</th>
              <th scope="col">Keputusan</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const choice = decisions[row.row_number] || row.default_decision;
              const inputRow = inputRows?.[row.row_number - 1];
              const fieldErrors = row.field_errors || {};
              const amountIssue =
                fieldErrors.debit ||
                fieldErrors.credit ||
                row.issues.some((issue) => /nominal|debet|kredit/i.test(issue));
              const firstErrorField = Object.keys(fieldErrors)[0] || "debit";
              return (
                <tr key={row.row_number}>
                  <th scope="row">{row.row_number}</th>
                  <td>
                    <span className={`explorer-manual-status explorer-manual-status-${row.status}`}>
                      {STATUS_LABELS[row.status] || row.status}
                    </span>
                    {row.match_details?.source === "unassigned_origin" && (
                      <p>Mirip data yang Asal KOP-nya belum diisi. Periksa sebelum memilih.</p>
                    )}
                    {row.issues.length > 0 && (
                      <ul className="explorer-manual-issues">
                        {row.issues.map((issue) => (
                          <li key={issue}>{issue}</li>
                        ))}
                      </ul>
                    )}
                    {row.status === "invalid" && amountIssue && inputRow && (
                      <p className="explorer-manual-entered-amount">
                        Nominal yang diisi: Debet{" "}
                        {inputRow.debit ? formatMoneyInput(inputRow.debit) : "(kosong)"} · Kredit{" "}
                        {inputRow.credit ? formatMoneyInput(inputRow.credit) : "(kosong)"}
                      </p>
                    )}
                    {row.status !== "invalid" && row.master_issues?.length > 0 && (
                      <ul className="explorer-manual-master-issues">
                        {row.master_issues.map((issue) => (
                          <li key={issue}>{issue}</li>
                        ))}
                      </ul>
                    )}
                    {row.matched_transaction && (
                      <div className="explorer-manual-match">
                        <strong>Data yang cocok</strong>
                        <span>
                          {formatDate(row.matched_transaction.transaction_date)} ·{" "}
                          {row.matched_transaction.description} · Periode{" "}
                          {row.matched_transaction.period || "-"}
                        </span>
                        <span>
                          Debet {formatMoney(row.matched_transaction.debit)} · Kredit{" "}
                          {formatMoney(row.matched_transaction.credit)}
                        </span>
                      </div>
                    )}
                    {row.inactive_master && (
                      <div className="explorer-manual-master-action">
                        {canManageMasters ? (
                          <button type="button" disabled={busy} onClick={onManageMasters}>
                            <ExternalLink size={14} /> Kelola master
                          </button>
                        ) : (
                          <span>
                            Minta pengelola master mendaftarkan atau mengaktifkan data ini.
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="explorer-manual-decision-cell">
                    {row.status === "invalid" ? (
                      <div className="explorer-manual-invalid-actions">
                        <button
                          type="button"
                          className="explorer-manual-fix-button"
                          disabled={busy}
                          onClick={() => onEditRow(row.row_number, firstErrorField)}
                        >
                          Perbaiki baris
                        </button>
                        <button
                          type="button"
                          className="explorer-manual-skip-button"
                          disabled={busy}
                          onClick={() =>
                            onDecision(row.row_number, choice === "skip" ? "pending" : "skip")
                          }
                        >
                          {choice === "skip" ? "Batalkan lewati" : "Lewati baris"}
                        </button>
                      </div>
                    ) : (
                      <select
                        value={choice}
                        aria-label={`Keputusan baris ${row.row_number}`}
                        disabled={busy}
                        onChange={(event) => onDecision(row.row_number, event.target.value)}
                      >
                        {getChoices(row, canOverwrite, insertionMode).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    )}
                    {choice === "overwrite" && (
                      <label className="explorer-manual-reason">
                        Alasan timpa
                        <input
                          minLength={3}
                          maxLength={1000}
                          required
                          disabled={busy}
                          value={reasons[row.row_number] || ""}
                          onChange={(event) => onReason(row.row_number, event.target.value)}
                          placeholder="Jelaskan alasan perubahan"
                        />
                      </label>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {hasMasterProposals && (
        <div className="explorer-manual-master-summary">
          <h4>{canManageMasters ? "Akan dibuat saat menyimpan" : "Master baru yang diperlukan"}</h4>
          <p>
            {canManageMasters
              ? "Master berikut ikut didaftarkan untuk transaksi yang dipilih."
              : "Transaksi yang dipilih memerlukan master berikut."}
          </p>
          <dl>
            {masterGroups.map(
              (group) =>
                group.records.length > 0 && (
                  <div key={group.type}>
                    <dt>
                      {group.title} ({group.records.length})
                    </dt>
                    <dd>
                      <ul>
                        {group.records.map((item) => (
                          <li key={item.key}>
                            {group.type === "accounts"
                              ? `${item.code}: ${item.name}`
                              : group.type === "pics"
                                ? `${item.name} · ${item.department_name}`
                                : item.name}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                ),
            )}
          </dl>
          {!canManageMasters && (
            <p className="explorer-manual-master-permission" role="alert">
              Pendaftaran master memerlukan izin Kelola master. Pengguna ini belum memiliki izin
              tersebut.
            </p>
          )}
        </div>
      )}
      {canOverwrite && (
        <p className="explorer-manual-review-note">
          Timpa hanya tersedia untuk kandidat perubahan yang jelas dan dicatat ke riwayat transaksi.
        </p>
      )}
    </section>
  );
}
