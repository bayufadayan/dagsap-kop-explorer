import {
  CalendarDays,
  Layers3,
  ListFilter,
  Plus,
  Table2,
} from "lucide-react";

import "./AppToolbar.css";

const toolbarItems = [
  {
    label: "Data KOP",
    icon: Table2,
  },
  {
    label: "Import Excel",
    icon: Plus,
    active: true,
  },
  {
    label: "Pilih tanggal",
    icon: CalendarDays,
  },
  {
    label: "Filter data",
    icon: ListFilter,
  },
  {
    label: "Kelompokkan data",
    icon: Layers3,
  },
];

function AppToolbar() {
  return (
    <nav className="app-toolbar" aria-label="Aksi utama">
      {toolbarItems.map(({ active = false, icon: Icon, label }) => (
        <button
          className={`app-toolbar__button${active ? " app-toolbar__button--active" : ""}`}
          type="button"
          aria-label={label}
          aria-pressed={active}
          title={label}
          key={label}
        >
          <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
        </button>
      ))}
    </nav>
  );
}

export default AppToolbar;
