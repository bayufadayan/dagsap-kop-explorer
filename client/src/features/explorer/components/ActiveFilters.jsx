import "./ActiveFilters.css";

import { X } from "lucide-react";

export default function ActiveFilters({ items, onRemove, onReset, showReset = false }) {
  if (!items.length && !showReset) return null;
  return (
    <section className="active-filters" aria-label="Filter aktif">
      <strong>Filter aktif</strong>
      <div className="active-filters-list">
        {items.map((item) => (
          <button
            type="button"
            key={item.key}
            onClick={() => onRemove(item.key)}
            aria-label={`Hapus filter ${item.label}`}
          >
            <span>{item.label}</span>
            <X size={15} aria-hidden="true" />
          </button>
        ))}
      </div>
      <button type="button" className="active-filters-reset" onClick={onReset}>
        Reset semua
      </button>
    </section>
  );
}
