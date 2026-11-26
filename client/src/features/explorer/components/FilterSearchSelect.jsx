import "./FilterSearchSelect.css";

import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

export default function FilterSearchSelect({
  label,
  value,
  empty,
  options,
  onChange,
  id: externalId,
  showLabel = true,
  disabled,
  invalid,
  describedBy,
  onOpenChange,
  onSearchChange,
  loading,
  error,
  onRetry,
  serverSearch = false,
  selectedLabel: displayLabel,
}) {
  const generatedId = useId();
  const id = externalId || generatedId;
  const triggerRef = useRef(null);
  const popupRef = useRef(null);
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState(-1);
  const selected = options.find(([key]) => String(key) === String(value));
  const selectedLabel = displayLabel || selected?.[1] || (value ? String(value) : empty || "");
  const choices = [
    ...(empty && (!serverSearch || !search.trim()) ? [["", empty]] : []),
    ...options,
  ];
  const query = search.trim().toLocaleLowerCase("id");
  const matches = serverSearch
    ? choices
    : choices.filter(([, text]) => String(text).toLocaleLowerCase("id").includes(query));
  const visible = matches.slice(0, 100);

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  useLayoutEffect(() => {
    if (!open) return;
    const popup = popupRef.current;
    const trigger = triggerRef.current;
    const parentPopover = trigger.closest("[popover]");
    function position() {
      const bounds = trigger.getBoundingClientRect();
      const below = window.innerHeight - bounds.bottom - 8;
      const above = bounds.top - 8;
      const upward = below < 240 && above > below;
      const width = Math.min(Math.max(bounds.width, 280), window.innerWidth - 16);
      Object.assign(popup.style, {
        left: `${Math.max(8, Math.min(bounds.left, window.innerWidth - width - 8))}px`,
        width: `${width}px`,
        top: upward ? "auto" : `${bounds.bottom + 5}px`,
        bottom: upward ? `${window.innerHeight - bounds.top + 5}px` : "auto",
        maxHeight: `${Math.max(100, Math.min(330, upward ? above : below))}px`,
      });
    }
    function outside(event) {
      if (!trigger.contains(event.target) && !popup.contains(event.target)) setOpen(false);
    }
    function parentToggle(event) {
      if (event.newState === "closed") setOpen(false);
    }
    popup.showPopover();
    position();
    inputRef.current?.focus();
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    parentPopover?.addEventListener("toggle", parentToggle);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      parentPopover?.removeEventListener("toggle", parentToggle);
      if (popup.matches(":popover-open")) popup.hidePopover();
    };
  }, [open]);

  useEffect(() => {
    if (open && active >= 0)
      document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, id, open]);

  function show() {
    setSearch("");
    onSearchChange?.("");
    setActive(-1);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    document.getElementById(id)?.focus();
  }

  function choose(key) {
    onChange(String(key));
    close();
  }

  return (
    <div className="filter-search-select">
      {showLabel && (
        <label className="filter-search-label" htmlFor={id}>
          {label}
        </label>
      )}
      <button
        id={id}
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={showLabel ? undefined : label}
        className={`filter-search-control${open ? " is-open" : ""}${value ? " has-value" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        aria-controls={`${id}-list`}
        onClick={() => (open ? close() : show())}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            show();
          }
        }}
      >
        <span>{selectedLabel}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={popupRef}
          popover="manual"
          className="filter-search-results"
          onBlur={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget) &&
              event.relatedTarget !== triggerRef.current
            )
              setOpen(false);
          }}
        >
          <div className="filter-search-input">
            <Search size={17} aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              autoComplete="off"
              aria-label={`Cari ${label}`}
              aria-expanded="true"
              aria-controls={`${id}-list`}
              aria-autocomplete="list"
              aria-activedescendant={active >= 0 ? `${id}-option-${active}` : undefined}
              value={search}
              placeholder={`Cari ${label.toLocaleLowerCase("id")}...`}
              onChange={(event) => {
                setSearch(event.target.value);
                onSearchChange?.(event.target.value);
                setActive(-1);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  close();
                } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  setActive((index) =>
                    visible.length
                      ? index < 0
                        ? event.key === "ArrowDown"
                          ? 0
                          : visible.length - 1
                        : (index + (event.key === "ArrowDown" ? 1 : visible.length - 1)) %
                          visible.length
                      : -1,
                  );
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  const choice = visible[active >= 0 ? active : 0];
                  if (choice && !loading && !error) choose(choice[0]);
                }
              }}
            />
          </div>
          <div id={`${id}-list`} role="listbox" aria-label={`Pilihan ${label}`}>
            {!loading &&
              !error &&
              visible.map(([key, text], index) => (
                <button
                  type="button"
                  id={`${id}-option-${index}`}
                  key={String(key)}
                  role="option"
                  aria-selected={String(key) === String(value)}
                  className={active === index ? "is-active" : undefined}
                  tabIndex={-1}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(key)}
                >
                  <span>{text}</span>
                  {String(key) === String(value) && <Check size={16} aria-hidden="true" />}
                </button>
              ))}
          </div>
          {loading && <p role="status">Memuat pilihan...</p>}
          {error && (
            <div role="alert">
              <p>Gagal memuat pilihan.</p>
              <button type="button" onClick={onRetry}>
                Coba lagi
              </button>
            </div>
          )}
          {!loading && !error && !matches.length && (
            <p role="status">Tidak ada pilihan yang cocok.</p>
          )}
          {matches.length > visible.length && (
            <p>Menampilkan 100 pilihan. Ketik untuk mempersempit pencarian.</p>
          )}
        </div>
      )}
    </div>
  );
}
