import "bootstrap/dist/css/bootstrap.min.css";
import "../src/styles/global.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import ExplorerManualEntry from "../src/features/explorer/components/ExplorerManualEntry";

export default function ManualEntryBrowserTest() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  const [mode, setMode] = useState(null);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState([]);
  const insertionContext = {
    gap: {
      above_id: "opening-balance",
      below_id: "first-transaction",
      above_version: 1,
      below_version: 1,
      default_date: "2026-04-01",
      min_date: "2026-04-01",
      max_date: "2026-04-08",
    },
    origin: "Pusat",
    view: { type: "table" },
  };

  useEffect(() => {
    if (!running) return;
    async function runChecks() {
      const checks = [];
      const check = (condition, label) => checks.push(`${condition ? "PASS" : "FAIL"}: ${label}`);
      const waitFor = async (predicate) => {
        for (let attempt = 0; attempt < 100; attempt += 1) {
          if (predicate()) return;
          await new Promise((resolve) => setTimeout(resolve, 20));
        }
        throw new Error("Timed out waiting for the modal");
      };
      const clickButton = (label) =>
        [...document.querySelectorAll("button")]
          .find((button) => button.textContent.trim() === label)
          ?.click();

      try {
        document.querySelector("#open-insertion").click();
        await waitFor(() => document.querySelector(".explorer-manual-dialog"));

        const expectedLabels = [
          "Tanggal",
          "Periode",
          "Divisi",
          "PIC",
          "Kode akun",
          "Nama akun",
          "Keterangan",
          "Debet",
          "Kredit",
          "Referensi",
          "Saldo Excel",
          "Departemen",
          "Asal KOP",
        ];
        const labels = [
          ...document.querySelectorAll(".explorer-manual-fields .explorer-manual-field > label"),
        ].map((label) => label.textContent.replace(/\s*Opsional$/, "").trim());
        check(
          JSON.stringify(labels) === JSON.stringify(expectedLabels),
          "all transaction fields remain visible in the intended order",
        );
        check(
          !document.querySelector(".explorer-manual-entry-hint") &&
            document
              .querySelector(".explorer-manual-field--pic_name .explorer-manual-optional")
              ?.textContent.trim() === "Opsional" &&
            document
              .querySelector(".explorer-manual-field--reported_balance .explorer-manual-optional")
              ?.textContent.trim() === "Opsional",
          "optional fields are marked inline without an extra help paragraph",
        );
        const sectionTitles = [
          ...document.querySelectorAll(".explorer-manual-field-section h4"),
        ].map((heading) => heading.textContent.trim());
        check(
          JSON.stringify(sectionTitles) ===
            JSON.stringify(["Rincian transaksi", "Nominal", "Data pendukung"]),
          "fields are grouped by transaction details, amounts, and supporting data",
        );
        const entryBody = document.querySelector(".explorer-manual-entry-body");
        const entryActions = document.querySelector(".explorer-manual-entry-actions");
        const bodyBounds = entryBody?.getBoundingClientRect();
        const actionBounds = entryActions?.getBoundingClientRect();
        check(
          entryBody &&
            entryActions &&
            !entryBody.contains(entryActions) &&
            getComputedStyle(entryBody).overflowY === "auto" &&
            bodyBounds.bottom <= actionBounds.top,
          "the scrolling form stays separate from the persistent action bar",
        );
        const detailGrid = document.querySelector(
          ".explorer-manual-field-section--transaction .explorer-manual-fields",
        );
        const detailColumns = detailGrid
          ? getComputedStyle(detailGrid).gridTemplateColumns.split(" ").length
          : 0;
        check(
          window.innerWidth < 960 || detailColumns === 3,
          "desktop form uses three columns for compact ledger entry",
        );
        const supportGrid = document.querySelector(
          ".explorer-manual-field-section--support .explorer-manual-fields",
        );
        const supportColumns = supportGrid
          ? getComputedStyle(supportGrid).gridTemplateColumns.split(" ").length
          : 0;
        check(
          window.innerWidth < 960 || supportColumns === 2,
          "support fields stay in balanced pairs on desktop",
        );
        check(
          document.querySelector(".explorer-manual-period-context strong")?.textContent.trim() ===
            "April 2026" &&
            !document.querySelector(
              ".explorer-manual-report input, .explorer-manual-report button",
            ),
          "insertion mode shows its report period as compact context",
        );
        check(
          document.querySelector('[aria-label="Baris 1: Tanggal"]')?.value === "2026-04-01",
          "insertion date still comes from its row context",
        );
        check(
          document.querySelectorAll(".explorer-manual-remove").length === 0,
          "a single row has no unavailable remove action",
        );
        const singleRow = document.querySelector(".explorer-manual-row");
        const singleRowLegend = singleRow?.querySelector("legend");
        check(
          singleRow?.classList.contains("explorer-manual-row--single") &&
            getComputedStyle(singleRow).borderTopWidth === "0px" &&
            singleRowLegend?.classList.contains("visually-hidden"),
          "a single transaction has a flat visual layout with an accessible legend",
        );

        [...document.querySelectorAll(".explorer-manual-entry-actions button")]
          .find((button) => button.textContent.includes("Tambah baris"))
          ?.click();
        await waitFor(() => document.querySelectorAll(".explorer-manual-remove").length === 2);
        document.querySelector('[aria-label="Hapus baris 2"]').click();
        await waitFor(() => document.querySelectorAll(".explorer-manual-row").length === 1);
        check(
          document.querySelectorAll(".explorer-manual-remove").length === 0,
          "remove action disappears again after returning to one row",
        );

        clickButton("Batal");
        await waitFor(() => !document.querySelector(".explorer-manual-dialog"));
        document.querySelector("#open-manual").click();
        await waitFor(() => document.querySelector(".explorer-manual-dialog"));
        check(
          !document.querySelector('.explorer-manual-report input[type="number"]')?.disabled &&
            !document.querySelector(".explorer-manual-report .filter-search-control")?.disabled,
          "manual mode keeps year and month editable",
        );
      } catch (error) {
        checks.push(`FAIL: ${error.message}`);
      }
      setResults(checks);
      setRunning(false);
    }
    runChecks();
  }, [running]);

  return (
    <QueryClientProvider client={queryClient}>
      <main className="container py-4">
        <h1>Transaction entry modal regression</h1>
        <button id="open-insertion" type="button" onClick={() => setMode("insertion")}>
          Open insertion modal
        </button>
        <button id="open-manual" type="button" onClick={() => setMode("manual")}>
          Open manual modal
        </button>
        <button type="button" disabled={running} onClick={() => setRunning(true)}>
          Run UI checks
        </button>
        <pre role="status" aria-live="polite">
          {results.join("\n")}
        </pre>
      </main>
      {mode && (
        <ExplorerManualEntry
          key={mode}
          defaultYear={2026}
          defaultMonth={4}
          insertionContext={mode === "insertion" ? insertionContext : undefined}
          onSave={async () => ({})}
          onValidate={async () => ({ rows: [] })}
          onCancel={() => setMode(null)}
          onSaved={() => setMode(null)}
          canManageMasters={false}
          canOverwrite={false}
          onManageMasters={() => {}}
        />
      )}
    </QueryClientProvider>
  );
}

createRoot(document.getElementById("root")).render(<ManualEntryBrowserTest />);
