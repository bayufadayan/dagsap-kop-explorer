import "./ImportCommitReviewPanel.css";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  commitOfficialImport,
  getOfficialImportReview,
  getOfficialImportRows,
  previewOfficialImport,
} from "../api/importsApi";
import { buildImportCommitPayload, getDecisionChoices, statusLabels } from "../helper/importReview";
import ImportOverwriteComparison from "./ImportOverwriteComparison";

export default function ImportCommitReviewPanel({
  batchId,
  counts = {},
  onCommitted,
  onCommitBusyChange,
}) {
  const [review, setReview] = useState(null);
  const [reviewAttempt, setReviewAttempt] = useState(0);
  const [committing, setCommitting] = useState(false);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filteredTotal, setFilteredTotal] = useState(counts.rows ?? 0);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [approved, setApproved] = useState({
    accounts: [],
    departments: [],
    pics: [],
    branches: [],
  });
  const [accountUpdates, setAccountUpdates] = useState([]);
  const [decisions, setDecisions] = useState({});
  const [bulkDecisions, setBulkDecisions] = useState({});
  const [reason, setReason] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bulkDecision, setBulkDecision] = useState("");
  const [bulkFeedback, setBulkFeedback] = useState("");
  const [error, setError] = useState("");
  const [committed, setCommitted] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState("");
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [targetRow, setTargetRow] = useState(null);
  const payload = useMemo(
    () =>
      review
        ? buildImportCommitPayload({
            review,
            approved,
            accountUpdates,
            decisions,
            bulkDecisions,
            acknowledged,
            reason,
          })
        : null,
    [review, approved, accountUpdates, decisions, bulkDecisions, acknowledged, reason],
  );
  const currentPreview = preview?.payload === payload ? preview.result : null;

  useEffect(() => {
    if (!payload) return;
    let active = true;
    const timer = setTimeout(async () => {
      setPreviewError("");
      try {
        const result = await previewOfficialImport(batchId, payload);
        if (active) setPreview({ payload, result });
      } catch (err) {
        if (active)
          setPreviewError(
            err.response?.data?.error?.message || "Ringkasan belum dapat diperiksa. Coba lagi.",
          );
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [batchId, payload, previewAttempt]);

  useEffect(() => {
    if (!targetRow || rowsLoading || !rows.some((item) => item.id === targetRow)) return;
    const element = document.getElementById(`review-row-${targetRow}`);
    element?.scrollIntoView({ block: "center" });
    element?.focus();
  }, [targetRow, rows, rowsLoading]);

  function goToBlocker(blocker) {
    if (blocker.row_id) {
      setStatusFilter("all");
      setPage(blocker.page);
      setTargetRow(blocker.row_id);
      if (statusFilter === "all" && page === blocker.page) {
        const element = document.getElementById(`review-row-${blocker.row_id}`);
        element?.scrollIntoView({ block: "center" });
        element?.focus();
      }
    } else if (blocker.target) {
      const element = document.getElementById(blocker.target);
      element?.scrollIntoView({ block: "center" });
      element?.focus();
    }
  }

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const result = await getOfficialImportReview(batchId);
        if (active) {
          setReview(result);
          setApproved((previous) => ({
            ...previous,
            departments: result.missing.departments.map((item) => item.key),
          }));
        }
      } catch (err) {
        if (active) setError(err.response?.data?.error?.message || "Gagal memuat review resmi");
      }
    }
    initialize();
    return () => {
      active = false;
    };
  }, [batchId, reviewAttempt]);

  useEffect(() => {
    if (!review) return;
    let active = true;
    async function load() {
      setBusy(true);
      setRowsLoading(true);
      setError("");
      try {
        const data = await getOfficialImportRows(batchId, page, 100, statusFilter);
        if (active) {
          setRows(data.rows);
          setTotalPages(Math.max(1, data.pagination.total_pages));
          setFilteredTotal(data.pagination.total);
        }
      } catch (err) {
        if (active) {
          setRows([]);
          setError(err.response?.data?.error?.message || "Gagal memuat baris review");
        }
      } finally {
        if (active) {
          setBusy(false);
          setRowsLoading(false);
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [batchId, review, page, statusFilter]);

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
    if (!review || busy || committed || !currentPreview?.ready) return;
    const totals = currentPreview.totals;
    if (
      !window.confirm(
        `Simpan import ini? ${totals.inserted} ditambahkan, ${totals.updated} diubah, ${totals.skipped} dilewati, ${totals.rejected} ditolak. Master yang disetujui ikut disimpan. Data dan versi diperiksa ulang saat penyimpanan.`,
      )
    )
      return;
    setBusy(true);
    setCommitting(true);
    onCommitBusyChange?.(true);
    setError("");
    try {
      const result = await commitOfficialImport(batchId, payload);
      setCommitted(result);
      onCommitted(result);
    } catch (err) {
      setError(
        err.response?.data?.error?.message ||
          "Commit gagal. Database tidak berubah apabila transaksi dibatalkan.",
      );
    } finally {
      setBusy(false);
      setCommitting(false);
      onCommitBusyChange?.(false);
    }
  }

  function selectStatus(status) {
    if (status === statusFilter && page === 1) return;
    setStatusFilter(status);
    setPage(1);
    setRows([]);
    setRowsLoading(true);
    setFilteredTotal(status === "all" ? (counts.rows ?? review.total_rows) : counts[status] || 0);
    setBulkDecision("");
    setBulkFeedback("");
  }

  function applyBulkDecision() {
    if (!review || statusFilter === "all" || statusFilter === "invalid" || !bulkDecision || busy)
      return;

    setBulkDecisions((previous) => {
      const next = { ...previous };
      if (bulkDecision === "__automatic__") delete next[statusFilter];
      else next[statusFilter] = bulkDecision;
      return next;
    });
    setDecisions((previous) =>
      Object.fromEntries(
        Object.entries(previous).filter(([, value]) => value.status !== statusFilter),
      ),
    );
    setBulkFeedback(
      bulkDecision === "__automatic__"
        ? `Keputusan otomatis dipulihkan untuk ${filteredTotal} baris ${statusLabels[statusFilter]?.toLowerCase() || statusFilter}.`
        : `Keputusan diterapkan ke ${filteredTotal} baris ${statusLabels[statusFilter]?.toLowerCase() || statusFilter}.`,
    );
    setBulkDecision("");
  }

  if (!review && !error)
    return <div className="text-secondary small my-3">Memuat review dan usulan master...</div>;
  if (!review)
    return (
      <div className="alert alert-danger small" role="alert">
        {error}
        <button
          type="button"
          className="btn btn-link btn-sm"
          onClick={() => {
            setError("");
            setReviewAttempt((value) => value + 1);
          }}
        >
          Coba muat review lagi
        </button>
      </div>
    );
  if (committed)
    return (
      <div className="alert alert-success small mt-3">
        <CheckCircle2 size={16} /> Import berhasil disimpan. {committed.inserted} transaksi
        ditambahkan, {committed.updated} diperbarui, {committed.skipped} dilewati. Tutup Inspector
        untuk melihat Data Explorer.
      </div>
    );

  const missing = currentPreview?.missing || review.missing;
  const masterProposals = [
    { type: "departments", title: "Divisi baru", records: missing.departments },
    { type: "accounts", title: "Akun baru", records: missing.accounts },
    { type: "branches", title: "Departemen baru", records: missing.branches || [] },
  ];
  const statusFilters = [
    ["all", "Semua", counts.rows ?? review.total_rows],
    ...Object.entries(statusLabels).map(([status, label]) => [status, label, counts[status] || 0]),
  ];
  const bulkChoices = getDecisionChoices(statusFilter, review.can_overwrite).filter(
    ([value]) => value,
  );

  return (
    <section className="kop-commit-review">
      <div
        className="kop-review-plan"
        aria-live="polite"
        aria-busy={!currentPreview && !previewError}
      >
        <h4>Rencana penyimpanan</h4>
        {currentPreview ? (
          <>
            <dl className="kop-review-totals">
              {[
                ["inserted", "Tambah"],
                ["updated", "Ubah"],
                ["skipped", "Lewati"],
                ["rejected", "Tolak"],
                ["pending", "Belum selesai"],
              ].map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{currentPreview.totals[key]}</dd>
                </div>
              ))}
            </dl>
            <p className="small text-secondary">
              Mencakup seluruh halaman, keputusan massal, dan pengecualian per baris. Data diperiksa
              ulang saat disimpan.
            </p>
            {currentPreview.blocker_count > 0 ? (
              <>
                <strong>Perlu diselesaikan ({currentPreview.blocker_count})</strong>
                <ul className="kop-review-checklist">
                  {currentPreview.blockers.map((blocker, index) => (
                    <li key={`${blocker.row_id || blocker.target}-${index}`}>
                      {blocker.row_id || blocker.target ? (
                        <button
                          type="button"
                          className="btn btn-link btn-sm"
                          disabled={busy}
                          onClick={() => goToBlocker(blocker)}
                        >
                          {blocker.row_number ? `Baris ${blocker.row_number}: ` : ""}
                          {blocker.message}
                        </button>
                      ) : (
                        blocker.message
                      )}
                    </li>
                  ))}
                </ul>
                {currentPreview.blocker_count > currentPreview.blockers.length && (
                  <p className="small">
                    Menampilkan 200 masalah pertama. Selesaikan masalah ini untuk melihat
                    berikutnya.
                  </p>
                )}
              </>
            ) : (
              <p className="text-success small mb-0">
                <CheckCircle2 size={16} /> Semua pemeriksaan awal selesai.
              </p>
            )}
          </>
        ) : (
          <p className="small mb-0">{previewError || "Memeriksa keputusan seluruh baris..."}</p>
        )}
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm mt-2"
          disabled={busy}
          onClick={() => {
            setPreview(null);
            setPreviewAttempt((value) => value + 1);
          }}
        >
          Periksa ulang ringkasan
        </button>
      </div>
      <h4>Review & Commit Resmi</h4>
      <p className="small text-secondary">
        Centang master yang disetujui. PIC baru ditambahkan otomatis saat transaksi disimpan.
        Baris dihitung ulang terhadap database saat commit.
      </p>
      {missing.pics.length > 0 && (
        <p className="small">PIC baru pada transaksi yang disimpan akan ditambahkan otomatis sesuai divisinya.</p>
      )}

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
                        group.records.some((item) => approved[group.type].includes(item.key)) &&
                        !group.records.every((item) => approved[group.type].includes(item.key));
                    }
                  }}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setApproved((previous) => ({
                      ...previous,
                      [group.type]: [
                        ...previous[group.type].filter(
                          (key) => !group.records.some((item) => item.key === key),
                        ),
                        ...(checked ? group.records.map((item) => item.key) : []),
                      ],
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
                      disabled={
                        busy || !review.can_manage_master || !review.can_update_shared_master
                      }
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
          Halaman {page}/{totalPages} · {filteredTotal} baris
        </span>
      </div>
      <p className="small text-secondary">
        Default: transaksi baru masuk, duplikat dilewati, kandidat revisi mempertahankan database.
        Status ambigu wajib dipilih. "Insert sebagai baru" dipakai bila dua transaksi identik memang
        sah.
      </p>
      <div className="kop-import-stats kop-review-status-filters" aria-label="Filter status baris">
        {statusFilters.map(([status, label, count]) => (
          <button
            key={status}
            type="button"
            aria-pressed={statusFilter === status}
            disabled={busy}
            onClick={() => selectStatus(status)}
          >
            {label} <span>{count}</span>
          </button>
        ))}
      </div>
      {statusFilter === "all" ? (
        <p className="small text-secondary kop-review-bulk-hint">
          Pilih satu status untuk menerapkan keputusan ke seluruh baris dengan status tersebut.
        </p>
      ) : statusFilter === "invalid" ? (
        <p className="small text-danger kop-review-bulk-hint">
          Baris invalid perlu ditinjau satu per satu. Setujui master atau perbaiki nilainya, lalu
          pilih keputusan pada baris terkait.
        </p>
      ) : (
        <div className="kop-review-bulk-toolbar">
          <label className="form-label small mb-0" htmlFor="kop-bulk-row-decision">
            Keputusan untuk {filteredTotal} baris {statusLabels[statusFilter]?.toLowerCase()}
          </label>
          <div className="d-flex gap-2 flex-wrap">
            <select
              id="kop-bulk-row-decision"
              className="form-select form-select-sm"
              value={bulkDecision}
              disabled={busy || filteredTotal === 0}
              onChange={(event) => setBulkDecision(event.target.value)}
            >
              <option value="">Pilih keputusan untuk semua baris</option>
              <option value="__automatic__">Kembalikan ke keputusan otomatis</option>
              {bulkChoices.map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-outline-success btn-sm"
              disabled={busy || !bulkDecision || filteredTotal === 0}
              onClick={applyBulkDecision}
            >
              {`Terapkan ke ${filteredTotal} baris`}
            </button>
          </div>
          {bulkDecisions[statusFilter] && (
            <span className="small text-success">
              Keputusan massal aktif:{" "}
              {getDecisionChoices(statusFilter, review.can_overwrite).find(
                ([value]) => value === bulkDecisions[statusFilter],
              )?.[1] || bulkDecisions[statusFilter]}
              {` untuk ${filteredTotal} baris.`}
            </span>
          )}
          {bulkFeedback && <span className="small text-success">{bulkFeedback}</span>}
        </div>
      )}
      {rowsLoading && <p className="small text-secondary">Memuat baris...</p>}
      <div className="kop-import-table-wrap">
        <table className="table table-sm align-middle">
          <thead>
            <tr>
              <th>Baris</th>
              <th>Keterangan</th>
              <th>Departemen</th>
              <th>Hasil awal</th>
              <th>Keputusan</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => {
              const rowDecision = decisions[item.id];
              const current =
                rowDecision?.decision === "__automatic__"
                  ? ""
                  : rowDecision?.decision || bulkDecisions[item.match_status] || "";
              const choices = getDecisionChoices(
                item.match_status,
                review.can_overwrite && Boolean(item.comparison),
              );
              const isOverwrite = current === "overwrite";
              return (
                <tr
                  key={item.id}
                  id={`review-row-${item.id}`}
                  tabIndex={-1}
                  className={targetRow === item.id ? "kop-review-target" : undefined}
                >
                  <td>{item.row_number}</td>
                  <td className="kop-import-description" title={item.data?.description}>
                    {item.data?.description}
                    {["period_candidate", "amount_candidate"].includes(item.match_status) && (
                      <ImportOverwriteComparison item={item} />
                    )}
                    {currentPreview?.blockers
                      .filter((blocker) => blocker.row_id === item.id)
                      .map((blocker) => (
                        <p className="text-danger small mb-0" key={blocker.row_id}>
                          {blocker.message}
                        </p>
                      ))}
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
                      onChange={(event) => {
                        const decision = event.target.value;
                        setDecisions((previous) => {
                          const next = { ...previous };
                          if (decision) {
                            next[item.id] = {
                              decision,
                              status: item.match_status,
                              ...(decision === "overwrite"
                                ? {
                                    expected_transaction_version:
                                      item.match_details?.expected_transaction_version,
                                  }
                                : {}),
                            };
                          } else if (bulkDecisions[item.match_status]) {
                            next[item.id] = {
                              decision: "__automatic__",
                              status: item.match_status,
                            };
                          } else {
                            delete next[item.id];
                          }
                          return next;
                        });
                      }}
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
      {!rows.length && !rowsLoading && !busy && (
        <p className="small text-secondary">Tidak ada baris dengan status ini.</p>
      )}
      <div className="kop-import-pagination">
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
      {(review.has_discrepancy || review.reconciliation !== "matched") && (
        <div className="kop-import-warning kop-import-danger" id="reconciliation" tabIndex={-1}>
          <AlertTriangle size={16} /> Rekonsiliasi: {review.reconciliation}.{" "}
          {review.reconciliation_reason || "Belum bisa dipastikan"}. Jangan commit tanpa memeriksa
          file.
        </div>
      )}
      {review.reconciliation === "unverifiable" && !review.has_discrepancy && (
        <label className="kop-review-master-choice">
          <input
            type="checkbox"
            id="kop-review-acknowledged"
            disabled={busy}
            checked={acknowledged}
            onChange={(event) => setAcknowledged(event.target.checked)}
          />{" "}
          Saya mengerti rekonsiliasi belum dapat diverifikasi.
        </label>
      )}
      {(review.has_discrepancy || review.reconciliation !== "matched") && (
        <div className="mb-2">
          <label className="form-label small" htmlFor="kop-review-reason">
            Alasan / catatan verifikasi (wajib)
          </label>
          <textarea
            id="kop-review-reason"
            disabled={busy}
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
        disabled={busy || !currentPreview?.ready}
        onClick={handleCommit}
      >
        {committing
          ? "Memproses commit..."
          : busy
            ? "Memuat baris..."
            : "Konfirmasi & Simpan ke MySQL"}
      </button>
      {!currentPreview?.ready && (
        <p className="small text-danger" role="status">
          Simpan belum tersedia:{" "}
          {previewError ||
            (currentPreview
              ? "selesaikan checklist di atas."
              : "menunggu pemeriksaan seluruh baris.")}
        </p>
      )}
      <p className="small text-secondary mt-2 mb-0">
        Seluruh pembuatan master, perubahan transaksi, dan audit disimpan dalam satu transaksi SQL.
        Jika ada konflik, commit dibatalkan.
      </p>
    </section>
  );
}
