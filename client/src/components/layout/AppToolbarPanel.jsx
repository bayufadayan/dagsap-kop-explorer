import PropTypes from "prop-types";
import { CalendarDays, FileSpreadsheet, Plus } from "lucide-react";

function PanelLayout({ children, description, title }) {
  return (
    <section
      className="app-toolbar-panel"
      id="app-toolbar-panel"
      aria-labelledby="app-toolbar-panel-title"
    >
      <h2 className="app-toolbar-panel__title" id="app-toolbar-panel-title">
        {title}
      </h2>
      <p className="app-toolbar-panel__description">{description}</p>
      {children}
    </section>
  );
}

PanelLayout.propTypes = {
  children: PropTypes.node.isRequired,
  description: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
};

function PanelButton({
  children,
  icon: Icon = null,
  onClick = null,
  variant = "primary",
}) {
  return (
    <button
      className={`app-toolbar-panel__button app-toolbar-panel__button--${variant}`}
      type="button"
      onClick={onClick}
    >
      {Icon && <Icon aria-hidden="true" size={20} strokeWidth={1.8} />}
      <span>{children}</span>
    </button>
  );
}

PanelButton.propTypes = {
  children: PropTypes.node.isRequired,
  icon: PropTypes.elementType,
  onClick: PropTypes.func,
  variant: PropTypes.oneOf(["primary", "secondary"]),
};

function AddDataPanel({ onImportExcel }) {
  return (
    <PanelLayout
      title="Tambah Data"
      description="Pilih cara untuk menambahkan data KOP."
    >
      <PanelButton
        icon={FileSpreadsheet}
        onClick={onImportExcel}
        variant="secondary"
      >
        Import Excel
      </PanelButton>
      <PanelButton icon={Plus} variant="secondary">
        Input Manual
      </PanelButton>
    </PanelLayout>
  );
}

AddDataPanel.propTypes = {
  onImportExcel: PropTypes.func,
};

function CalendarField({ label }) {
  return (
    <label className="app-toolbar-panel__field">
      <span>{label}</span>
      <span className="app-toolbar-panel__input">
        <input type="text" inputMode="numeric" placeholder="dd/mm/yyyy" />
        <CalendarDays aria-hidden="true" size={17} strokeWidth={1.8} />
      </span>
    </label>
  );
}

CalendarField.propTypes = {
  label: PropTypes.string.isRequired,
};

function CalendarPanel() {
  return (
    <PanelLayout
      title="Periode Data"
      description="Pilih rentang tanggal data yang ingin ditampilkan."
    >
      <CalendarField label="Tanggal mulai" />
      <CalendarField label="Tanggal selesai" />
      <PanelButton>Terapkan Periode</PanelButton>
    </PanelLayout>
  );
}

function SelectField({ label }) {
  return (
    <label className="app-toolbar-panel__field">
      <span>{label}</span>
      <select defaultValue="all">
        <option value="all">Semua</option>
      </select>
    </label>
  );
}

SelectField.propTypes = {
  label: PropTypes.string.isRequired,
};

function FilterPanel() {
  return (
    <PanelLayout
      title="Filter Data"
      description="Saring data berdasarkan kategori dan status."
    >
      <SelectField label="Kategori" />
      <SelectField label="Status" />
      <PanelButton>Terapkan Filter</PanelButton>
    </PanelLayout>
  );
}

const layerOptions = [
  { label: "Data utama", defaultChecked: true },
  { label: "Data duplikat" },
  { label: "Kandidat revisi" },
  { label: "Data ambigu" },
];

function LayerPanel() {
  return (
    <PanelLayout
      title="Lapisan Data"
      description="Atur data yang ditampilkan pada canvas."
    >
      <div className="app-toolbar-panel__options">
        {layerOptions.map(({ defaultChecked = false, label }) => (
          <label className="app-toolbar-panel__toggle-row" key={label}>
            <span>{label}</span>
            <input type="checkbox" defaultChecked={defaultChecked} />
            <span className="app-toolbar-panel__toggle" aria-hidden="true" />
          </label>
        ))}
      </div>
    </PanelLayout>
  );
}

const viewOptions = ["Table", "Chart", "Pivot"];

function ViewPanel() {
  return (
    <PanelLayout
      title="Tampilan Data"
      description="Pilih cara data ditampilkan."
    >
      <div className="app-toolbar-panel__view-options">
        {viewOptions.map((label, index) => (
          <label className="app-toolbar-panel__radio-row" key={label}>
            <input
              type="radio"
              name="data-view"
              value={label.toLowerCase()}
              defaultChecked={index === 0}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </PanelLayout>
  );
}

function AppToolbarPanel({ activeItem, onImportExcel }) {
  switch (activeItem) {
    case "add":
      return <AddDataPanel onImportExcel={onImportExcel} />;
    case "calendar":
      return <CalendarPanel />;
    case "filter":
      return <FilterPanel />;
    case "layer":
      return <LayerPanel />;
    case "view":
      return <ViewPanel />;
    default:
      return null;
  }
}

AppToolbarPanel.propTypes = {
  activeItem: PropTypes.string,
  onImportExcel: PropTypes.func,
};

export default AppToolbarPanel;
