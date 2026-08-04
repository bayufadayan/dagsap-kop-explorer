import { useState } from "react";
import PropTypes from "prop-types";
import {
  CalendarDays,
  Layers3,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRight,
  Plus,
  SlidersHorizontal,
} from "lucide-react";

import AppToolbarPanel from "./AppToolbarPanel";
import "./AppToolbar.css";

const TOOLBAR_ICON_SIZE = 16;
const TOOLBAR_ICON_STROKE_WIDTH = 1.7;

const toolbarItems = [
  {
    id: "add",
    label: "Tambah data",
    icon: Plus,
  },
  {
    id: "calendar",
    label: "Pilih periode",
    icon: CalendarDays,
  },
  {
    id: "filter",
    label: "Filter data",
    icon: SlidersHorizontal,
  },
  {
    id: "layer",
    label: "Lapisan data",
    icon: Layers3,
  },
  {
    id: "view",
    label: "Tampilan data",
    icon: PanelRight,
  },
];

function ToolbarButton({ icon: Icon, isActive, label, onClick }) {
  return (
    <button
      className={`app-toolbar__button${isActive ? " app-toolbar__button--active" : ""}`}
      type="button"
      aria-label={label}
      aria-pressed={isActive}
      title={label}
      onClick={onClick}
    >
      <Icon
        aria-hidden="true"
        size={TOOLBAR_ICON_SIZE}
        strokeWidth={TOOLBAR_ICON_STROKE_WIDTH}
      />
    </button>
  );
}

ToolbarButton.propTypes = {
  icon: PropTypes.elementType.isRequired,
  isActive: PropTypes.bool.isRequired,
  label: PropTypes.string.isRequired,
  onClick: PropTypes.func.isRequired,
};

function AppToolbar({
  activeItem = null,
  controls,
  onImportExcel = null,
  onItemClick,
  periodRange = null,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleCollapseClick = () => {
    const willCollapse = !isCollapsed;

    setIsCollapsed(willCollapse);

    if (willCollapse) {
      onItemClick(null);
    }
  };

  const handleItemClick = (itemId) => {
    const nextActiveItem = activeItem === itemId ? null : itemId;
    onItemClick(nextActiveItem);
  };

  const CollapseIcon = isCollapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <div className="app-toolbar-control">
      <div className="app-toolbar-control__top">
        <nav className="app-toolbar" aria-label="Kontrol data KOP">
          <button
            className="app-toolbar__button"
            type="button"
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? "Buka toolbar" : "Tutup toolbar"}
            title={isCollapsed ? "Buka toolbar" : "Tutup toolbar"}
            onClick={handleCollapseClick}
          >
            <CollapseIcon
              aria-hidden="true"
              size={TOOLBAR_ICON_SIZE}
              strokeWidth={TOOLBAR_ICON_STROKE_WIDTH}
            />
          </button>

          {!isCollapsed &&
            toolbarItems.map(({ icon, id, label }) => (
              <ToolbarButton
                icon={icon}
                isActive={activeItem === id}
                label={label}
                key={id}
                onClick={() => handleItemClick(id)}
              />
            ))}
        </nav>

        {periodRange && (
          <div className="app-toolbar__period" aria-label={`Periode aktif ${periodRange}`}>
            <CalendarDays aria-hidden="true" size={16} strokeWidth={1.8} />
            <span>
              <small>Periode aktif</small>
              <strong>{periodRange}</strong>
            </span>
          </div>
        )}
      </div>

      {!isCollapsed && (
        <AppToolbarPanel
          activeItem={activeItem}
          controls={controls}
          onImportExcel={onImportExcel}
        />
      )}
    </div>
  );
}

AppToolbar.propTypes = {
  activeItem: PropTypes.string,
  controls: PropTypes.object.isRequired,
  onImportExcel: PropTypes.func,
  onItemClick: PropTypes.func.isRequired,
  periodRange: PropTypes.string,
};

export default AppToolbar;
