import "bootstrap/dist/css/bootstrap.min.css";
import "../src/styles/global.css";
import "../src/features/imports/components/ImportInspectorModal.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import api from "../src/api/client";
import ImportInspectorModal from "../src/features/imports/components/ImportInspectorModal";
import OfficialImportDraftResults from "../src/features/imports/components/OfficialImportDraftResults";

export default function ImportReviewBrowserTest() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  const [showInspector, setShowInspector] = useState(false);
  const [batch, setBatch] = useState("batch-a");
  const [results, setResults] = useState([]);
  const [run, setRun] = useState(false);
  const counts = {
    rows: 205,
    new: 203,
    amount_candidate: 1,
    ambiguous: 1,
    invalid: 0,
    exact_duplicate: 0,
  };
  const draft = { batch_id: batch, counts, reconciliation: { status: "unverifiable", totals: {} } };

  useEffect(() => {
    const rows = Array.from({ length: 205 }, (_, index) => ({
      id: `row-${index}`,
      row_number: index + 2,
      match_status: index === 0 ? "amount_candidate" : index === 204 ? "ambiguous" : "new",
      data: {
        description: `Transaksi uji ${index + 1}`,
        transaction_date: "2026-11-10",
        period: "I",
        debit: "100.00",
        credit: "0.00",
        account_code: "1000",
        department_name: "Finance",
      },
      match_details: { expected_transaction_version: 3 },
      comparison:
        index === 0
          ? {
              id: "tx-1",
              report_id: "report-1",
              asal_kop: "Pusat",
              version: 3,
              transaction_date: "2026-11-10",
              description: "Transaksi uji 1",
              period: "I",
              debit: "200.00",
              credit: "0.00",
              account_code_snapshot: "1000",
              department_name_snapshot: "Finance",
            }
          : null,
    }));
    api.defaults.adapter = async (config) => {
      const payload = typeof config.data === "string" ? JSON.parse(config.data) : config.data;
      let data;
      let meta;
      if (config.url.startsWith("/masters/")) {
        data = [];
        meta = { total_pages: 1, total: 0 };
      } else if (config.url.endsWith("/review"))
        data = {
          review_version: 1,
          total_rows: 205,
          can_manage_master: true,
          can_update_shared_master: true,
          can_overwrite: true,
          reconciliation: "unverifiable",
          has_discrepancy: false,
          missing: {
            accounts: [{ key: "1000", name: "Cash", row_number: 2 }],
            departments: [],
            pics: [],
            branches: [],
            conflicts: [],
            inactive: [],
          },
        };
      else if (config.url.endsWith("/rows")) {
        const filtered =
          config.params.filter === "all"
            ? rows
            : rows.filter((item) => item.match_status === config.params.filter);
        data = filtered.slice(
          (config.params.page - 1) * config.params.limit,
          config.params.page * config.params.limit,
        );
        meta = {
          total: filtered.length,
          total_pages: Math.ceil(filtered.length / config.params.limit),
        };
      } else if (config.url.endsWith("/preview")) {
        const totals = { inserted: 0, updated: 0, skipped: 0, rejected: 0, pending: 0 };
        const blockers = [];
        for (const [index, item] of rows.entries()) {
          const override = payload.row_decisions.find((entry) => entry.row_id === item.id);
          const bulk = payload.bulk_row_decisions.find(
            (entry) => entry.match_status === item.match_status,
          );
          const automatic =
            item.match_status === "new"
              ? "insert"
              : item.match_status === "amount_candidate"
                ? "keep_database"
                : "pending";
          const decision =
            override?.decision ||
            (!payload.row_decision_resets.includes(item.id) && bulk?.decision) ||
            automatic;
          totals[
            decision === "pending"
              ? "pending"
              : decision === "overwrite"
                ? "updated"
                : ["insert", "insert_as_new"].includes(decision)
                  ? "inserted"
                  : "skipped"
          ]++;
          if (decision === "pending")
            blockers.push({
              row_id: item.id,
              row_number: item.row_number,
              page: Math.floor(index / 100) + 1,
              message: "Pilih keputusan untuk baris ini",
            });
        }
        if (!payload.approved_masters.accounts.includes("1000"))
          blockers.push({
            row_id: "row-0",
            row_number: 2,
            page: 1,
            message: "Setujui master Cash",
          });
        if (!payload.override_reason)
          blockers.push({
            target: "kop-review-reason",
            message: "Isi alasan / catatan verifikasi.",
          });
        if (!payload.acknowledge_unverifiable)
          blockers.push({ target: "kop-review-acknowledged", message: "Konfirmasi rekonsiliasi." });
        data = {
          totals,
          blockers,
          blocker_count: blockers.length,
          ready: blockers.length === 0,
          missing: {
            accounts: [{ key: "1000", name: "Cash", row_number: 2 }],
            departments: [],
            pics: [],
            branches: [],
            conflicts: [],
            inactive: [],
          },
        };
      } else throw new Error(`Fixture does not allow ${config.url}`);
      await new Promise((resolve) => setTimeout(resolve, 20));
      return { status: 200, statusText: "OK", headers: {}, config, data: { data, meta } };
    };
    return () => {
      delete api.defaults.adapter;
    };
  }, []);

  useEffect(() => {
    if (!run) return;
    async function test() {
      const check = (condition, label) => {
        if (!condition) throw new Error(label);
        setResults((previous) => [...previous, `PASS: ${label}`]);
      };
      const wait = async (predicate) => {
        for (let index = 0; index < 120; index++) {
          if (predicate()) return;
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
        throw new Error("Timed out waiting for UI");
      };
      const button = (label) =>
        [...document.querySelectorAll("button")].find(
          (element) => element.textContent.trim() === label,
        );
      const select = (element, value) => {
        element.value = value;
        element.dispatchEvent(new Event("change", { bubbles: true }));
      };
      button("Review & Commit").click();
      await wait(
        () =>
          document.querySelector('[aria-label="Keputusan baris 2"]') &&
          document.querySelector(".kop-review-checklist"),
      );
      const comparison = document.querySelector(".kop-overwrite-comparison");
      comparison.open = true;
      check(
        comparison.textContent.includes("tx-1") && comparison.textContent.includes("Berubah"),
        "Pembanding identitas dan nominal tersedia sebelum overwrite",
      );
      select(document.querySelector('[aria-label="Keputusan baris 2"]'), "overwrite");
      const master = [...document.querySelectorAll("label")]
        .find((element) => element.textContent.includes("Cash"))
        .querySelector("input");
      master.click();
      const reason = document.querySelector("#kop-review-reason");
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(
        reason,
        "Sudah diperiksa",
      );
      reason.dispatchEvent(new Event("input", { bubbles: true }));
      document.querySelector("#kop-review-acknowledged").click();
      await wait(() => document.querySelector("#kop-review-reason").value === "Sudah diperiksa");
      button("Tutup Review").click();
      await wait(() => button("Review & Commit"));
      check(
        document.querySelector(".kop-commit-review").closest("[hidden]"),
        "Menutup review menyembunyikan panel",
      );
      button("Review & Commit").click();
      await wait(() => !document.querySelector(".kop-commit-review").closest("[hidden]"));
      check(
        document.querySelector('[aria-label="Keputusan baris 2"]').value === "overwrite" &&
          master.checked &&
          reason.value === "Sudah diperiksa" &&
          document.querySelector("#kop-review-acknowledged").checked,
        "Pilihan baris, master, catatan dan konfirmasi bertahan setelah buka ulang",
      );
      await wait(() =>
        [...document.querySelectorAll(".kop-review-checklist button")].some((element) =>
          element.textContent.includes("Baris 206"),
        ),
      );
      [...document.querySelectorAll(".kop-review-checklist button")]
        .find((element) => element.textContent.includes("Baris 206"))
        .click();
      await wait(() => document.activeElement.id === "review-row-row-204");
      check(
        document.querySelector('[aria-label="Keputusan baris 206"]'),
        "Checklist membuka dan memfokuskan baris di halaman 3",
      );
      select(document.querySelector('[aria-label="Keputusan baris 206"]'), "skip");
      await wait(
        () =>
          button("Konfirmasi & Simpan ke MySQL") &&
          !button("Konfirmasi & Simpan ke MySQL").disabled,
      );
      check(
        !document.querySelector(".kop-review-checklist"),
        "Checklist tuntas mengaktifkan simpan",
      );
      const newFilter = [...document.querySelectorAll(".kop-review-status-filters button")].find(
        (element) => element.textContent.startsWith("Baru"),
      );
      newFilter.click();
      await wait(
        () =>
          document.querySelector("#kop-bulk-row-decision") &&
          !document.querySelector("#kop-bulk-row-decision").disabled,
      );
      select(document.querySelector("#kop-bulk-row-decision"), "skip");
      await wait(
        () => button("Terapkan ke 203 baris") && !button("Terapkan ke 203 baris").disabled,
      );
      button("Terapkan ke 203 baris").click();
      await wait(() =>
        document.querySelector(".kop-review-totals")?.textContent.includes("Lewati204"),
      );
      button("Tutup Review").click();
      await wait(() => button("Review & Commit"));
      button("Review & Commit").click();
      await wait(() =>
        document
          .querySelector(".kop-review-bulk-toolbar")
          .textContent.includes("Keputusan massal aktif"),
      );
      check(true, "Keputusan massal mencakup semua halaman dan bertahan setelah buka ulang");
      setBatch("batch-b");
      await wait(() => button("Review & Commit") && !document.querySelector(".kop-commit-review"));
      button("Review & Commit").click();
      await wait(
        () =>
          document.querySelector("#kop-review-reason") &&
          document.querySelector('[aria-label="Keputusan baris 2"]'),
      );
      check(
        document.querySelector("#kop-review-reason").value === "" &&
          document.querySelector('[aria-label="Keputusan baris 2"]').value === "" &&
          !document.querySelector("#kop-review-acknowledged").checked,
        "Draft baru memulai state review bersih",
      );
      setShowInspector(true);
      await wait(() => document.querySelector("#kop-import-file"));
      const XLSX = await import("xlsx");
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.aoa_to_sheet([
          ["Tanggal", "Keterangan", "Debit", "Kredit", "Periode"],
          ["10/11/2026", "Data sintetis", "100", "0", "I"],
        ]),
        "Laporan",
      );
      const transfer = new DataTransfer();
      transfer.items.add(
        new File([XLSX.write(workbook, { type: "array", bookType: "xlsx" })], "regression.xlsx"),
      );
      const input = document.querySelector("#kop-import-file");
      input.files = transfer.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await wait(() => document.querySelector(".kop-import-file-status"));
      const originalConfirm = window.confirm;
      let confirmations = 0;
      try {
        window.confirm = () => {
          confirmations++;
          return false;
        };
        document.querySelector('[aria-label="Tutup inspector"]').click();
        await new Promise((resolve) => setTimeout(resolve, 20));
        check(
          document.querySelector('[role="dialog"]') && confirmations === 1,
          "Batal konfirmasi tutup mempertahankan pekerjaan",
        );
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        check(
          document.querySelector('[role="dialog"]') && confirmations === 2,
          "Escape juga meminta konfirmasi saat pekerjaan belum disimpan",
        );
        const leave = new Event("beforeunload", { cancelable: true });
        window.dispatchEvent(leave);
        check(leave.defaultPrevented, "Muat ulang mendapat peringatan pekerjaan belum disimpan");
        window.confirm = () => true;
        document.querySelector('[aria-label="Tutup inspector"]').click();
        await wait(() => !document.querySelector('[role="dialog"]'));
        check(true, "Konfirmasi tutup mengakhiri pemeriksaan");
      } finally {
        window.confirm = originalConfirm;
      }
      setResults((previous) => [...previous, "DONE: Semua regression UI lulus"]);
    }
    test().catch((error) => setResults((previous) => [...previous, `FAIL: ${error.message}`]));
  }, [run]);

  return (
    <QueryClientProvider client={queryClient}>
      <main className="container py-3">
        <h1>Regression UI import</h1>
        <p>Data sintetis, API fixture. Tidak mengakses database.</p>
        <button className="btn btn-outline-success" onClick={() => setRun(true)} disabled={run}>
          Jalankan regression UI
        </button>
        <ol aria-label="Hasil regression">
          {results.map((result) => (
            <li key={result}>{result}</li>
          ))}
        </ol>
        <OfficialImportDraftResults
          key={batch}
          draft={draft}
          onReset={() => setBatch("batch-b")}
          onCommitted={() => {}}
        />
      </main>
      {showInspector && <ImportInspectorModal onClose={() => setShowInspector(false)} />}
    </QueryClientProvider>
  );
}

createRoot(document.getElementById("root")).render(<ImportReviewBrowserTest />);
