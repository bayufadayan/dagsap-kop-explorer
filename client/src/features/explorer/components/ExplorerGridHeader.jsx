import { ArrowDown, ArrowUp, Filter, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  formatMoneyFilterInput,
  getMoneyInputCaretPosition,
  normalizeMoneyFilterInput,
} from "../helper/explorerFormat";

export default function ExplorerGridHeader({
  displayName,
  columnKey,
  filterValue,
  onFilter,
  onSort,
  sortBy,
  sortOrder,
  sortable,
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [operator, setOperator] = useState("contains");
  const [draft, setDraft] = useState("");
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const isMoney = ["debit", "credit", "reported_balance"].includes(columnKey);
  const current =
    typeof filterValue === "string"
      ? { operator: "contains", value: filterValue }
      : filterValue || { operator: "contains", value: "" };

  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    function handlePointer(event) {
      if (!panelRef.current?.contains(event.target) && !triggerRef.current?.contains(event.target))
        setOpen(false);
    }
    function handleKey(event) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    function closeOnScroll(event) {
      if (!panelRef.current?.contains(event.target)) setOpen(false);
    }
    function closeOnResize() {
      setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    document.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", closeOnResize);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("scroll", closeOnScroll, true);
      window.removeEventListener("resize", closeOnResize);
    };
  }, [open]);

  function toggleFilter(event) {
    event.stopPropagation();
    if (open) return setOpen(false);
    const rect = triggerRef.current.getBoundingClientRect();
    setPosition({
      left: Math.max(8, Math.min(rect.right - 280, window.innerWidth - 288)),
      top: Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - 310)),
    });
    setOperator(current.operator);
    const initialValue = current.value;
    setDraft(
      isMoney && /^-?\d+(?:\.\d{1,2})?$/.test(initialValue)
        ? formatMoneyFilterInput(initialValue.replace(".", ","))
        : initialValue,
    );
    setOpen(true);
  }

  function apply(event) {
    event.preventDefault();
    const value = isMoney ? normalizeMoneyFilterInput(draft.trim()) : draft.trim();
    onFilter(columnKey, value ? { operator, value } : "");
    setOpen(false);
  }

  return (
    <div className="explorer-grid-header">
      {sortable ? (
        <button
          type="button"
          className="explorer-grid-sort"
          aria-label={`Urutkan ${displayName}${sortBy === columnKey ? (sortOrder === "asc" ? ", naik" : ", turun") : ""}`}
          onClick={() => onSort(columnKey)}
        >
          <span>{displayName}</span>
          {sortBy === columnKey &&
            (sortOrder === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
        </button>
      ) : (
        <span className="explorer-grid-header-label">{displayName}</span>
      )}
      {onFilter && (
        <button
          ref={triggerRef}
          type="button"
          className={`explorer-grid-filter-trigger${current.value ? " is-active" : ""}`}
          aria-label={`Filter ${displayName}${current.value ? ", aktif" : ""}`}
          aria-expanded={open}
          aria-haspopup="dialog"
          onMouseDown={(event) => event.stopPropagation()}
          onClick={toggleFilter}
        >
          <Filter size={14} />
        </button>
      )}
      {onFilter && open &&
        createPortal(
          <form
            ref={panelRef}
            className="explorer-grid-filter-popover"
            role="dialog"
            aria-label={`Filter ${displayName}`}
            style={position}
            onSubmit={apply}
            onMouseDown={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Escape") {
                setOpen(false);
                triggerRef.current?.focus();
              }
            }}
          >
            <div className="explorer-grid-filter-heading">
              <strong>Filter {displayName}</strong>
              <button
                type="button"
                aria-label="Tutup filter"
                onClick={() => {
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                <X size={16} />
              </button>
            </div>
            <label>
              Kondisi
              <select value={operator} onChange={(event) => setOperator(event.target.value)}>
                <option value="contains">Mengandung</option>
                <option value="notContains">Tidak mengandung</option>
                <option value="equals">Sama dengan</option>
                <option value="startsWith">Diawali dengan</option>
                <option value="endsWith">Diakhiri dengan</option>
              </select>
            </label>
            <label>
              Nilai
              <input
                ref={inputRef}
                value={draft}
                inputMode={isMoney ? "decimal" : undefined}
                onChange={(event) => {
                  if (!isMoney) {
                    setDraft(event.target.value);
                    return;
                  }
                  const input = event.target;
                  const raw = input.value;
                  const formatted = formatMoneyFilterInput(raw);
                  const caret = getMoneyInputCaretPosition(raw, input.selectionStart, formatted);
                  setDraft(formatted);
                  window.requestAnimationFrame(() => input.setSelectionRange(caret, caret));
                }}
                maxLength={
                  ["transaction_date", "period", "debit", "credit", "reported_balance"].includes(
                    columnKey,
                  )
                    ? 50
                    : columnKey === "account_name"
                      ? 180
                    : 150
                }
                placeholder={columnKey === "transaction_date" ? "YYYY-MM-DD" : "Masukkan nilai"}
              />
            </label>
            <div className="explorer-grid-filter-actions">
              <button
                type="button"
                onClick={() => {
                  onFilter(columnKey, "");
                  setOpen(false);
                }}
              >
                Hapus
              </button>
              <button type="submit">Terapkan</button>
            </div>
          </form>,
          document.body,
        )}
    </div>
  );
}
