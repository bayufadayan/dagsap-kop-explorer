import PropTypes from "prop-types";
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

function AppToolbar({ activeItem = null, onItemClick }) {
  return (
    <nav className="app-toolbar" aria-label="Aksi utama">
      {toolbarItems.map(({ icon: Icon, label }) => {
        const isActive = activeItem === label;

        return (
          <button
            className={`app-toolbar__button${isActive ? " app-toolbar__button--active" : ""}`}
            type="button"
            aria-label={label}
            aria-pressed={isActive}
            title={label}
            key={label}
            onClick={() => onItemClick(label)}
          >
            <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
          </button>
        );
      })}
    </nav>
  );
}

AppToolbar.propTypes = {
  activeItem: PropTypes.string,
  onItemClick: PropTypes.func.isRequired,
};

export default AppToolbar;
