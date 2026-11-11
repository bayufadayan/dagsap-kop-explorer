import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";

import {
  commitOfficialImport,
  getOfficialImportReview,
  getOfficialImportRows,
} from "../api/importsApi";

export default function ImportCommitReviewPanel({ batchId, onCommitted }) {
  const [review, setReview] = useState(null);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [approved, setApproved] = useState({
    accounts: [],
    departments: [],
    pics: [],
    branches: [],
  });
  const [accountUpdates, setAccountUpdates] = useState([]);
  const [decisions, setDecisions] = useState({});
  const [reason, setReason] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [committed, setCommitted] = useState(null);

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const result = await getOfficialImportReview(batchId);
        if (active) setReview(result);
      } catch (err) {
        if (active) setError(err.response?.data?.error?.message || "Gagal memuat review resmi");
      }
    }
    initialize();
    return () => {
      active = false;
    };
  }, [batchId]);

  useEffect(() => {
    if (!review) return;
    let active = true;
    async function load() {
      setBusy(true);
      try {
        const data = await getOfficialImportRows(batchId, page, 100);
        if (active) {
          setRows(data.rows);
          setTotalPages(Math.max(1, data.pagination.total_pages));
        }
      } catch (err) {
        if (active) setError(err.response?.data?.error?.message || "Gagal memuat baris review");
      } finally {
        if (active) setBusy(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [batchId, review, page]);

  function toggleMaster(type, key, enabled) {
    setApproved((previous) => ({
      ...previous,
      [type]: enabled ? [...previous[type], key] : previous[type].filter((value) => value !== key),
    }));
  }

  function toggleAccountUpdate(item, enabled) {
    setAccountUpdates((previous) => {
      const other = previous.filter((entry) => entry.code !== item.code);
      return enabled
        ? [
            ...other,
            { code: item.code, name: item.excel_name, expected_version: item.expected_version },
          ]
        : other;
    });
  }

  async function handleCommit() {
    if (!review || busy || committed) return;
    if (
      !window.confirm(
        "Simpan hasil import ke MySQL? Master yang disetujui dan transaksi akan disimpan sekaligus, serta seluruh perubahan diaudit.",
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const result = await commitOfficialImport(batchId, {
        review_version: review.review_version,
        approved_masters: approved,
        account_updates: accountUpdates,
        row_decisions: Object.entries(decisions)
          .filter(([, decision]) => decision)
          .map(([row_id, value]) => ({
            row_id,
            decision: value.decision,
            ...(value.expected_transaction_version && {
              expected_transaction_version: value.expected_transaction_version,
            }),
          })),
        acknowledge_unverifiable: acknowledged,
        override_reason: reason.trim() || undefined,
      });
      setCommitted(result);
      onCommitted(result);
    } catch (err) {
      setError(
        err.response?.data?.error?.message ||
          "Commit gagal. Database tidak berubah apabila transaksi dibatalkan.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!review && !error)
    return <div className="text-secondary small my-3">Memuat review dan usulan master...</div>;
  if (!review) return <div className="alert alert-danger small">{error}</div>;
  if (committed)
    return (
      <div className="alert alert-success small mt-3">
        <CheckCircle2 size={16} /> Import berhasil disimpan. {committed.inserted} transaksi
        ditambahkan, {committed.updated} diperbarui, {committed.skipped} dilewati. Tutup Inspector
        untuk melihat Data Explorer.
      </div>
    );

  const missing = review.missing;
  const masterProposals = [
    { type: "departments", title: "Departemen baru", records: missing.departments },
    { type: "accounts", title: "Akun baru", records: missing.accounts },
    { type: "pics", title: "PIC mapping baru", records: missing.pics },
    { type: "branches", title: "Depo/Cabang baru", records: missing.branches || [] },
  ];

  return (
    <section className="kop-commit-review">
      <h4>Review & Commit Resmi</h4>
      <p className="small text-secondary">
        Centang hanya master yang disetujui. Tidak ada master yang otomatis didaftarkan tanpa
        persetujuan. Baris dihitung ulang terhadap database saat commit.
      </p>
      {missing.inactive.map((message, index) => (
        <div key={index} className="alert alert-danger small py-2">
          {message}
        </div>
      ))}
      {masterProposals.map((group) => (
        <div key={group.type} className="kop-review-masters">
          <strong>
            {group.title} ({group.records.length})
          </strong>
          {group.records.length ? (
            <>
              <label className="kop-review-master-choice kop-review-select-all">
                <input
                  type="checkbox"
                  aria-label={`Pilih semua ${group.title.toLowerCase()}`}
                  disabled={!review.can_manage_master || busy}
                  checked={group.records.every((item) => approved[group.type].includes(item.key))}
                  ref={(input) => {
                    if (input) {
                      input.indeterminate =
                        approved[group.type].length > 0 &&
                        approved[group.type].length < group.records.length;
                    }
                  }}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setApproved((previous) => ({
                      ...previous,
                      [group.type]: checked ? group.records.map((item) => item.key) : [],
                    }));
                  }}
                />
                <span>Pilih semua</span>
              </label>
              {group.records.map((item) => (
                <label key={item.key} className="kop-review-master-choice">
                  <input
                    type="checkbox"
                    disabled={!review.can_manage_master || busy}
                    checked={approved[group.type].includes(item.key)}
                    onChange={(event) => toggleMaster(group.type, item.key, event.target.checked)}
                  />
                  <span>
                    {item.code ? `${item.code}: ` : ""}
                    {item.name}
                    {item.department_name ? ` · ${item.department_name}` : ""}{" "}
                    <small>(baris {item.row_number})</small>
                  </span>
                </label>
              ))}
            </>
          ) : (
            <p className="small text-secondary mb-0">Tidak ada master baru.</p>
          )}
        </div>
      ))}
      {missing.conflicts.length > 0 && (
        <div className="kop-review-masters">
          <strong>Konflik data master ({missing.conflicts.length})</strong>
          {missing.conflicts.map((item, index) => (
            <div key={`${item.key}-${index}`} className="small py-2">
              {item.type === "account_name" ? (
                <>
                  <div>
                    Akun {item.code}: Database <strong>{item.database_name}</strong> · Excel{" "}
                    <strong>{item.excel_name}</strong>
                  </div>
                  <label className="kop-review-master-choice">
                    <input
                      type="checkbox"
                      disabled={!review.can_manage_master || !review.can_update_shared_master}
                      checked={accountUpdates.some(
                        (entry) => entry.code === item.code && entry.name === item.excel_name,
                      )}
                      onChange={(event) => toggleAccountUpdate(item, event.target.checked)}
                    />{" "}
                    Perbarui nama master mengikuti Excel (default: ikuti database)
                  </label>
                </>
              ) : (
                <div className="text-danger">
                  <AlertTriangle size={14} /> {item.issue}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="kop-import-map-header">
        <h3>Keputusan per baris</h3>
        <span>
          Halaman {page}/{totalPages} · {review.total_rows} baris
        </span>
      </div>
      <p className="small text-secondary">
        Default: transaksi baru masuk, duplikat dilewati, kandidat revisi mempertahankan database.
        Status ambigu wajib dipilih. "Insert sebagai baru" dipakai bila dua transaksi identik memang
        sah.
      </p>
      <div className="kop-import-table-wrap">
        <table className="table table-sm align-middle">
          <thead>
            <tr>
              <th>Baris</th>
              <th>Keterangan</th>
              <th>Depo/Cabang</th>
              <th>Hasil awal</th>
              <th>Keputusan</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => {
              const current = decisions[item.id]?.decision || "";
              const choices =
                item.match_status === "new"
                  ? [
                      ["", "Otomatis: Insert"],
                      ["skip", "Lewati"],
                    ]
                  : item.match_status === "exact_duplicate" ||
                      item.match_status === "historical_match"
                    ? [
                        ["", "Otomatis: Lewati"],
                        ["insert_as_new", "Insert sebagai baru"],
                      ]
                    : item.match_status === "invalid"
                      ? [
                          ["", "Cek ulang setelah master"],
                          ["skip", "Lewati baris"],
                          ["insert_as_new", "Insert baru (jika cocok)"],
                        ]
                      : item.match_status === "ambiguous"
                        ? [
                            ["", "Pilih keputusan"],
                            ["skip", "Lewati"],
                            ["insert_as_new", "Insert sebagai baru"],
                          ]
                        : [
                            ["", "Otomatis: Pertahankan DB"],
                            ["insert_as_new", "Insert sebagai baru"],
                            ...(review.can_overwrite ? [["overwrite", "Overwrite kandidat"]] : []),
                          ];
              const isOverwrite = current === "overwrite";
              return (
                <tr key={item.id}>
                  <td>{item.row_number}</td>
                  <td className="kop-import-description" title={item.data?.description}>
                    {item.data?.description}
                  </td>
                  <td>{item.data?.depo_cabang || "-"}</td>
                  <td>
                    {item.match_details?.source === "unassigned_origin"
                      ? "Mirip data tanpa Asal KOP — melewati baris tidak mengisi Asal KOP data lama"
                      : item.match_status}
                  </td>
                  <td>
                    <select
                      aria-label={`Keputusan baris ${item.row_number}`}
                      className="form-select form-select-sm"
                      value={current}
                      disabled={busy}
                      onChange={(event) =>
                        setDecisions((previous) => ({
                          ...previous,
                          [item.id]: event.target.value
                            ? {
                                decision: event.target.value,
                                ...(event.target.value === "overwrite"
                                  ? {
                                      expected_transaction_version:
                                        item.match_details?.expected_transaction_version,
                                    }
                                  : {}),
                              }
                            : undefined,
                        }))
                      }
                    >
                      {choices.map(([value, label]) => (
                        <option value={value} key={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    {isOverwrite && (
                      <small className="text-danger">
                        Akan mengubah transaksi versi{" "}
                        {item.match_details?.expected_transaction_version ?? "?"}
                      </small>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="d-flex justify-content-between my-2">
        <button
          className="btn btn-outline-secondary btn-sm"
          type="button"
          disabled={busy || page === 1}
          onClick={() => setPage((value) => value - 1)}
        >
          Sebelumnya
        </button>
        <button
          className="btn btn-outline-secondary btn-sm"
          type="button"
          disabled={busy || page >= totalPages}
          onClick={() => setPage((value) => value + 1)}
        >
          Berikutnya
        </button>
      </div>
      {review.reconciliation !== "matched" && (
        <div className="kop-import-warning kop-import-danger">
          <AlertTriangle size={16} /> Rekonsiliasi: {review.reconciliation}.{" "}
          {review.reconciliation_reason || "Belum bisa dipastikan"}. Jangan commit tanpa memeriksa
          file.
        </div>
      )}
      {review.reconciliation === "unverifiable" && !review.has_discrepancy && (
        <label className="kop-review-master-choice">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
          />{" "}
          Saya mengerti rekonsiliasi belum dapat diverifikasi.
        </label>
      )}
      {review.reconciliation !== "matched" && (
        <div className="mb-2">
          <label className="form-label small" htmlFor="kop-review-reason">
            Alasan / catatan verifikasi (wajib)
          </label>
          <textarea
            id="kop-review-reason"
            className="form-control form-control-sm"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            maxLength={1000}
          />
        </div>
      )}
      {review.has_discrepancy && !review.can_override_reconciliation && (
        <p className="small text-danger">
          Commit diblokir: akun tidak memiliki permission imports.validation.override.
        </p>
      )}
      {error && (
        <div className="alert alert-danger small mt-2" role="alert">
          {error}
        </div>
      )}
      <button
        type="button"
        className="btn btn-success mt-2"
        disabled={
          busy ||
          Boolean(missing.inactive.length) ||
          (review.has_discrepancy && !review.can_override_reconciliation)
        }
        onClick={handleCommit}
      >
        {busy ? "Memproses commit..." : "Konfirmasi & Simpan ke MySQL"}
      </button>
      <p className="small text-secondary mt-2 mb-0">
        Seluruh pembuatan master, perubahan transaksi, dan audit disimpan dalam satu transaksi SQL.
        Jika ada konflik, commit dibatalkan.
      </p>
    </section>
  );
}
