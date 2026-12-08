import { AlertTriangle, CheckCircle2, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";

import { cancelOfficialImport, getOfficialImportRows } from "../api/importsApi";
import ImportCommitReviewPanel from "./ImportCommitReviewPanel";

export default function OfficialImportDraftResults({
  draft,
  onReset,
  onCommitted,
  onCommitBusyChange,
  onGuideReviewChange,
  onGuideCancel,
}) {
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cancelled, setCancelled] = useState(false);
  const [showCommitReview, setShowCommitReview] = useState(false);
  const [reviewOpened, setReviewOpened] = useState(false);
  const [commitBusy, setCommitBusy] = useState(false);
  const [committed, setCommitted] = useState(false);
  const [filter, setFilter] = useState("all");
  const [issueFilter, setIssueFilter] = useState("");
  const [showAllIssueSummaries, setShowAllIssueSummaries] = useState(false);
  const [showRows, setShowRows] = useState(false);
  const rowsRef = useRef(null);
  const requestRef = useRef(0);
  const reconciliation = draft.reconciliation;
  const balances = reconciliation.balance_checks;
  const previousBalance = reconciliation.previous_period_balance_check;
  const totals = reconciliation.totals;

  function formatRupiah(value) {
    if (value === null || value === undefined) return "-";
    const [whole, fraction = "00"] = String(value).split(".");
    const negative = whole.startsWith("-");
    const grouped = (negative ? whole.slice(1) : whole).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return `${negative ? "-" : ""}Rp${grouped}${fraction === "00" ? "" : `,${fraction}`}`;
  }

  async function loadRows(nextPage, nextFilter = filter, nextIssue = issueFilter) {
    const request = ++requestRef.current;
    if (nextFilter !== filter || nextIssue !== issueFilter) setRows([]);
    setFilter(nextFilter);
    setIssueFilter(nextIssue);
    setShowRows(true);
    setBusy(true);
    setError("");
    try {
      const result = await getOfficialImportRows(
        draft.batch_id,
        nextPage,
        50,
        nextFilter,
        nextIssue || undefined,
      );
      if (request !== requestRef.current) return;
      setRows(result.rows);
      setPage(nextPage);
      setTotalPages(Math.max(1, result.pagination.total_pages));
    } catch (err) {
      if (request !== requestRef.current) return;
      setRows([]);
      setError(err.response?.data?.error?.message || "Gagal memuat hasil review");
    } finally {
      if (request === requestRef.current) setBusy(false);
    }
  }

  function selectFilter(value) {
    loadRows(1, value === filter && showRows && value !== "all" ? "all" : value, "");
    requestAnimationFrame(() =>
      rowsRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
    );
  }

  function selectIssue(issue) {
    loadRows(1, "all", issue === issueFilter ? "" : issue);
    requestAnimationFrame(() =>
      rowsRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
    );
  }

  const firstFilters = [
    ["all", `${draft.counts.rows} baris`],
    ...(draft.counts.manual > 0 ? [["manual", `${draft.counts.manual} input manual`]] : []),
    ["new", `${draft.counts.new} baru`],
    ["exact_duplicate", `${draft.counts.exact_duplicate} duplikat`],
    ["ambiguous", `${draft.counts.ambiguous} ambigu`],
    ["invalid", `${draft.counts.invalid} invalid`],
  ];
  const secondFilters = [
    ["historical_match", `${draft.counts.historical_match} kecocokan historis`],
    ["period_candidate", `${draft.counts.period_candidate} revisi periode`],
    ["amount_candidate", `${draft.counts.amount_candidate} revisi nominal`],
    ["master_conflicts", `${draft.master_conflicts_count} masalah/perbedaan master`],
  ];
  const issueSummaries = draft.issue_summaries || [];
  const visibleIssueSummaries = showAllIssueSummaries
    ? issueSummaries
    : issueSummaries.slice(0, 10);

  async function cancelDraft() {
    if (
      !window.confirm("Batalkan draft validasi resmi ini? Tidak ada transaksi yang akan dihapus.")
    )
      return;
    setBusy(true);
    try {
      await cancelOfficialImport(draft.batch_id);
      setCancelled(true);
      onGuideCancel?.();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Gagal membatalkan draft");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="kop-official-result">
      <div className="kop-import-map-header">
        <h3>Validasi Resmi Backend</h3>
        <span>Draft #{draft.batch_id.slice(0, 8)}</span>
      </div>
      <div className="kop-import-stats">
        {firstFilters.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={showRows && filter === value && !issueFilter}
            disabled={cancelled || committed}
            className={
              value === "invalid"
                ? draft.counts.invalid
                  ? "text-danger"
                  : "text-success"
                : undefined
            }
            onClick={() => selectFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="kop-import-stats">
        {secondFilters.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={showRows && filter === value && !issueFilter}
            disabled={cancelled || committed}
            onClick={() => selectFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {issueSummaries.length > 0 && (
        <section className="kop-import-issue-summary" aria-label="Ringkasan masalah validasi">
          <div className="kop-import-map-header">
            <h4>Masalah validasi berulang</h4>
            <span>{issueSummaries.length} jenis</span>
          </div>
          <div className="kop-import-issue-list">
            {visibleIssueSummaries.map(({ issue, count }) => (
              <button
                key={issue}
                type="button"
                aria-pressed={issueFilter === issue}
                disabled={cancelled || committed}
                onClick={() => selectIssue(issue)}
              >
                <strong>{count} baris</strong>
                <span>{issue}</span>
              </button>
            ))}
          </div>
          {issueSummaries.length > 10 && (
            <button
              type="button"
              className="btn btn-link btn-sm p-0 mt-2"
              onClick={() => setShowAllIssueSummaries((value) => !value)}
            >
              {showAllIssueSummaries
                ? "Tampilkan lebih sedikit"
                : `Tampilkan ${issueSummaries.length - 10} jenis lainnya`}
            </button>
          )}
          {issueFilter && (
            <p className="small text-secondary mt-2 mb-0">
              Filter aktif. Klik masalah yang sama lagi untuk menampilkan semua baris.
            </p>
          )}
        </section>
      )}
      <div
        className={`kop-import-warning ${reconciliation.status === "mismatch" ? "kop-import-danger" : ""}`}
      >
        <AlertTriangle size={16} />
        <span>
          Rekonsiliasi: <strong>{reconciliation.status}</strong>. {reconciliation.reason}
        </span>
      </div>
      {previousBalance && (
        <div
          className={`kop-reconciliation-details ${previousBalance.status === "mismatch" ? "kop-reconciliation-mismatch" : ""}`}
        >
          <strong>Pencocokan saldo antarbulan</strong>
          {previousBalance.status === "matched" ? (
            <div>
              Saldo awal file {formatRupiah(previousBalance.current_opening_balance)} cocok dengan
              saldo akhir hitung laporan{" "}
              {String(previousBalance.previous_report.month).padStart(2, "0")}/
              {previousBalance.previous_report.year} (
              {formatRupiah(previousBalance.previous_ending_balance)}).
            </div>
          ) : previousBalance.status === "mismatch" ? (
            <div>
              Saldo awal file {formatRupiah(previousBalance.current_opening_balance)} berbeda dari
              saldo akhir hitung laporan{" "}
              {String(previousBalance.previous_report.month).padStart(2, "0")}/
              {previousBalance.previous_report.year} (
              {formatRupiah(previousBalance.previous_ending_balance)}). Selisih{" "}
              {formatRupiah(previousBalance.difference)}.
            </div>
          ) : (
            <div>Belum dibandingkan: {previousBalance.reason}.</div>
          )}
        </div>
      )}
      {totals?.footer && (
        <div className="kop-reconciliation-details">
          <strong>Rekap Excel (baris {reconciliation.footer_row})</strong>
          <div>
            Debet: {formatRupiah(totals.footer.debit)} · Kredit:{" "}
            {formatRupiah(totals.footer.credit)} · Saldo: {formatRupiah(totals.footer.balance)}
          </div>
          {totals.matched_scope && (
            <div>
              Total debet/kredit cocok (
              {totals.matched_scope === "including_opening"
                ? "termasuk saldo awal"
                : "hanya transaksi"}
              ).
            </div>
          )}
          {reconciliation.footer_balance_match === false && (
            <div className="text-danger">
              Saldo akhir rekap tidak cocok dengan perhitungan{" "}
              {formatRupiah(balances.expected_end_balance)}.
            </div>
          )}
          {!reconciliation.totals_match && (
            <div className="text-danger">
              Total file tidak sama dengan rekap. Periksa cakupan laporan sebelum import.
            </div>
          )}
        </div>
      )}
      {balances?.mismatches?.length > 0 && (
        <div className="kop-reconciliation-details kop-reconciliation-mismatch">
          <strong>{balances.mismatches.length} selisih saldo berjalan terdeteksi</strong>
          {balances.mismatches.slice(0, 10).map((item) => (
            <div key={item.row_number}>
              Baris {item.row_number}: Excel {formatRupiah(item.reported)}, hasil hitung{" "}
              {formatRupiah(item.expected)} (selisih {formatRupiah(item.difference)}).
            </div>
          ))}
          {balances.mismatches.length > 10 && (
            <div>Masih ada {balances.mismatches.length - 10} selisih lainnya.</div>
          )}
        </div>
      )}
      {balances?.status === "unverifiable" && (
        <div className="kop-import-warning">
          <AlertTriangle size={14} />
          <span>Saldo berjalan belum bisa dipastikan: {balances.reason}.</span>
        </div>
      )}
      {committed ? (
        <div className="alert alert-success small">
          Import resmi sudah tersimpan. Tutup Inspector untuk melihat transaksi di Data Explorer.
        </div>
      ) : cancelled ? (
        <div className="alert alert-secondary small">
          Draft telah dibatalkan.{" "}
          <button className="btn btn-link btn-sm" type="button" onClick={onReset}>
            Inspeksi ulang
          </button>
        </div>
      ) : (
        <>
          <p className="small text-secondary mt-2">
            Draft belum mengubah transaksi aktif. Gunakan Review & Commit untuk mendaftarkan master
            yang disetujui dan menyimpan hasilnya.
          </p>
          {error && <div className="alert alert-danger small">{error}</div>}
          <div className="d-flex gap-2 flex-wrap my-2">
            <button
              type="button"
              className="btn btn-success btn-sm"
              data-guide="import-review-toggle"
              disabled={busy || commitBusy}
              onClick={() => {
                setReviewOpened(true);
                onGuideReviewChange?.(!showCommitReview);
                setShowCommitReview((value) => !value);
              }}
            >
              {showCommitReview ? "Tutup Review" : "Review & Commit"}
            </button>
            <button
              type="button"
              className="btn btn-outline-success btn-sm"
              disabled={busy || commitBusy}
              onClick={() => loadRows(1, "all")}
            >
              Lihat hasil per baris
            </button>
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              disabled={busy || commitBusy}
              onClick={cancelDraft}
            >
              Batalkan draft
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              disabled={busy || commitBusy}
              onClick={onReset}
            >
              Kembali mengatur file
            </button>
          </div>
          {reviewOpened && (
            <div hidden={!showCommitReview}>
              <ImportCommitReviewPanel
                key={draft.batch_id}
                onCommitBusyChange={(value) => {
                  setCommitBusy(value);
                  onCommitBusyChange?.(value);
                }}
                batchId={draft.batch_id}
                counts={draft.counts}
                onCommitted={(result) => {
                  setCommitted(true);
                  onCommitted?.(result);
                }}
              />
            </div>
          )}
          {busy && (
            <p className="small text-secondary">
              <LoaderCircle size={14} /> Memuat...
            </p>
          )}
          <div ref={rowsRef} aria-live="polite">
            {showRows && !busy && !error && (
              <p className="small text-secondary">
                {issueFilter ? (
                  <>Baris dengan masalah: {issueFilter}.</>
                ) : (
                  <>
                    Menampilkan:{" "}
                    {[...firstFilters, ...secondFilters].find(([value]) => value === filter)?.[1]}.
                  </>
                )}
                {rows.length === 0 && " Tidak ada baris untuk kategori ini."}
              </p>
            )}
          </div>
          {rows.length > 0 && (
            <div className="kop-import-table-wrap">
              <table className="table table-sm align-middle">
                <thead>
                  <tr>
                    <th>Baris</th>
                    <th>Sumber</th>
                    <th>Tanggal</th>
                    <th>Keterangan</th>
                    <th>Departemen</th>
                    <th>Status</th>
                    <th>Validasi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id}>
                      <td>{item.row_number}</td>
                      <td>{item.data?.source === "manual" ? "Input manual" : "Excel"}</td>
                      <td>{item.data?.transaction_date || "-"}</td>
                      <td>{item.data?.description || "-"}</td>
                      <td>{item.data?.depo_cabang || "-"}</td>
                      <td>
                        <span className="badge text-bg-light">
                          {item.match_details?.source === "unassigned_origin"
                            ? "Mirip data tanpa Asal KOP"
                            : item.match_status}
                        </span>
                      </td>
                      <td>
                        {item.issues?.length ? (
                          <span className="text-danger" title={item.issues.join("; ")}>
                            <AlertTriangle size={13} /> {issueFilter || item.issues[0]}
                          </span>
                        ) : (
                          <span className="text-success">
                            <CheckCircle2 size={14} /> OK
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {rows.length > 0 && (
            <div className="kop-import-pagination">
              <span>
                Halaman {page} / {totalPages}
              </span>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  disabled={busy || page <= 1}
                  onClick={() => loadRows(page - 1)}
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  disabled={busy || page >= totalPages}
                  onClick={() => loadRows(page + 1)}
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
