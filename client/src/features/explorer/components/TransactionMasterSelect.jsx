import "./TransactionMasterSelect.css";

import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { getMasterData } from "../../masters/api/mastersApi";

export default function TransactionMasterSelect({
  id,
  type,
  value,
  valueField = "name",
  label,
  disabled,
  canCreate,
  departmentId,
  departmentName,
  inputRef,
  invalid,
  describedBy,
  onSelect,
  popupLayer = 1045,
  suggestionOnly = false,
}) {
  const listId = useId();
  const controlRef = useRef(null);
  const popupRef = useRef(null);
  const searchRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const [newValue, setNewValue] = useState("");
  const menuOpen = open && (!suggestionOnly || Boolean(search.trim()));
  useLayoutEffect(() => {
    if (!menuOpen) return;
    function positionMenu() {
      const bounds = controlRef.current?.getBoundingClientRect();
      const popup = popupRef.current;
      if (!bounds || !popup) return;
      const below = window.innerHeight - bounds.bottom - 12;
      const above = bounds.top - 12;
      const upward = below < 240 && above > below;
      Object.assign(popup.style, {
        zIndex: String(popupLayer),
        left: `${bounds.left}px`,
        width: `${bounds.width}px`,
        top: upward ? "auto" : `${bounds.bottom + 6}px`,
        bottom: upward ? `${window.innerHeight - bounds.top + 6}px` : "auto",
        maxHeight: `${Math.max(44, Math.min(300, upward ? above : below))}px`,
      });
    }
    function handleScroll(event) {
      if (!popupRef.current?.contains(event.target)) positionMenu();
    }
    function handleOutside(event) {
      if (!controlRef.current?.contains(event.target) && !popupRef.current?.contains(event.target))
        setOpen(false);
    }
    positionMenu();
    window.addEventListener("resize", positionMenu);
    window.addEventListener("scroll", handleScroll, true);
    document.addEventListener("pointerdown", handleOutside);
    return () => {
      window.removeEventListener("resize", positionMenu);
      window.removeEventListener("scroll", handleScroll, true);
      document.removeEventListener("pointerdown", handleOutside);
    };
  }, [menuOpen, popupLayer]);
  useEffect(() => {
    if (open && active >= 0) {
      document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [open, active, listId]);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim().slice(0, 100)), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const needsDepartment = type === "pic-mappings";
  const results = useQuery({
    queryKey: ["transaction-master-options", type, query, departmentId],
    queryFn: () =>
      getMasterData(type, {
        q: query,
        limit: 20,
        ...(needsDepartment ? { department_id: departmentId } : {}),
      }),
    enabled:
      open && (!suggestionOnly || Boolean(query)) && (!needsDepartment || Boolean(departmentId)),
  });
  const rows =
    (suggestionOnly && !search.trim()) || (needsDepartment && !departmentId)
      ? []
      : results.data?.rows || [];
  const loading =
    (!needsDepartment || departmentId) &&
    (results.isPending || results.isFetching || query !== search.trim().slice(0, 100));
  const failed = (!needsDepartment || departmentId) && results.isError;
  const text = search.trim();
  const exact = rows.some(
    (row) => String(row[valueField]).toLocaleLowerCase() === text.toLocaleLowerCase(),
  );
  const allowNew =
    canCreate && text && !exact && !loading && !failed && (!needsDepartment || departmentName);
  const count = rows.length + (allowNew ? 1 : 0);

  function choose(item) {
    onSelect(item);
    setNewValue(item.isNew ? item[valueField] : "");
    setOpen(false);
    setActive(-1);
  }

  return (
    <div
      className="transaction-master-select"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          searchRef.current?.focus();
          setOpen(false);
        }
      }}
      onBlur={(event) => {
        if (
          !event.currentTarget.contains(event.relatedTarget) &&
          !popupRef.current?.contains(event.relatedTarget)
        )
          setOpen(false);
      }}
    >
      <div
        ref={controlRef}
        className={`transaction-master-input${value ? " has-value" : ""}${suggestionOnly ? " suggestion-only" : ""}`}
      >
        <input
          id={id}
          className={suggestionOnly ? "form-control form-control-sm" : undefined}
          ref={(element) => {
            searchRef.current = element;
            inputRef?.(element);
          }}
          role="combobox"
          autoComplete="off"
          aria-expanded={menuOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          disabled={disabled || (needsDepartment && !departmentName)}
          value={open ? search : value}
          placeholder={
            needsDepartment && !departmentName
              ? "Pilih departemen dahulu"
              : `Cari ${label.toLowerCase()}...`
          }
          maxLength={valueField === "code" ? 40 : type === "accounts" ? 180 : 150}
          onFocus={() => {
            setOpen(true);
            setSearch("");
            setActive(-1);
          }}
          onClick={() => {
            if (!open) {
              setOpen(true);
              setSearch("");
              setActive(-1);
            }
          }}
          onChange={(event) => {
            if (suggestionOnly && value) onSelect({ [valueField]: "" });
            setSearch(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && open) {
              event.stopPropagation();
              setOpen(false);
              return;
            }
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              setActive((index) =>
                count
                  ? index < 0
                    ? event.key === "ArrowDown"
                      ? 0
                      : count - 1
                    : (index + (event.key === "ArrowDown" ? 1 : count - 1)) % count
                  : -1,
              );
            }
            if (event.key === "Enter") {
              event.preventDefault();
              if (open && failed) {
                results.refetch();
                return;
              }
              if (open && active >= 0 && !loading && !failed) {
                if (active < rows.length) choose(rows[active]);
                else if (allowNew && active === rows.length)
                  choose({ [valueField]: text, isNew: true });
              } else setOpen(true);
            }
          }}
        />
        {value && (
          <button
            type="button"
            disabled={disabled}
            aria-label={`Kosongkan ${label}`}
            className="transaction-master-clear"
            onClick={() => choose({ [valueField]: "" })}
          >
            ×
          </button>
        )}
        {!suggestionOnly && (
          <button
            type="button"
            className="transaction-master-toggle"
            disabled={disabled || (needsDepartment && !departmentName)}
            aria-label={`${open ? "Tutup" : "Buka"} pilihan ${label}`}
            aria-expanded={open}
            aria-controls={listId}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              searchRef.current?.focus();
              setSearch("");
              setActive(-1);
              setOpen(!open);
            }}
          >
            <ChevronDown size={17} aria-hidden="true" />
          </button>
        )}
      </div>
      {newValue && value === newValue && (
        <small>Master baru, dibuat saat transaksi disimpan.</small>
      )}
      {menuOpen &&
        createPortal(
          <div ref={popupRef} className="transaction-master-menu">
            {loading ? (
              <p role="status">Memuat pilihan...</p>
            ) : failed ? (
              <div role="alert">
                <p>Gagal memuat pilihan.</p>
                <button type="button" onClick={() => results.refetch()}>
                  Coba lagi
                </button>
              </div>
            ) : (
              <>
                <div id={listId} role="listbox" aria-label={`Pilihan ${label}`}>
                  {rows.map((item, index) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected={active === index}
                      id={`${listId}-${index}`}
                      key={item.id}
                      tabIndex={-1}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => choose(item)}
                    >
                      {type === "accounts" ? `${item.code} · ${item.name}` : item.name}
                    </button>
                  ))}
                  {allowNew && (
                    <button
                      type="button"
                      role="option"
                      aria-selected={active === rows.length}
                      id={`${listId}-${rows.length}`}
                      tabIndex={-1}
                      className="transaction-master-create"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => choose({ [valueField]: text, isNew: true })}
                    >
                      + Tambah “{text}”
                    </button>
                  )}
                </div>
                {!rows.length && (
                  <p>
                    {text
                      ? "Tidak ada pilihan yang cocok."
                      : "Ketik untuk mencari atau menambah data."}
                  </p>
                )}
                {results.data?.pagination?.total_pages > 1 && (
                  <p>Menampilkan 20 pilihan. Ketik lebih lengkap untuk mempersempit pencarian.</p>
                )}
                {!canCreate && (
                  <p>
                    {type === "kop-origins"
                      ? "Tambah Asal KOP melalui Master Data."
                      : "Penambahan master memerlukan izin Kelola master."}
                  </p>
                )}
              </>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
