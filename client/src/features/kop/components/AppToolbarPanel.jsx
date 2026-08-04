import { useState } from "react";
import PropTypes from "prop-types";
import { FileSpreadsheet, Info, Plus } from "lucide-react";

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

function PanelButton({ children, disabled = false, icon: Icon = null, onClick, variant = "primary" }) {
  return (
    <button
      className={`app-toolbar-panel__button app-toolbar-panel__button--${variant}`}
      type="button"
      disabled={disabled}
      onClick={onClick}
    >
      {Icon && <Icon aria-hidden="true" size={20} strokeWidth={1.8} />}
      <span>{children}</span>
    </button>
  );
}

PanelButton.propTypes = {
  children: PropTypes.node.isRequired,
  disabled: PropTypes.bool,
  icon: PropTypes.elementType,
  onClick: PropTypes.func,
  variant: PropTypes.oneOf(["primary", "secondary"]),
};

function AddDataPanel({ onImportExcel }) {
  return (
    <PanelLayout title="Tambah Data" description="Tambahkan data KOP melalui alur yang tersedia.">
      <PanelButton icon={FileSpreadsheet} onClick={onImportExcel} variant="secondary">
        Import Excel
      </PanelButton>
      <PanelButton disabled icon={Plus} variant="secondary">
        Input Manual
      </PanelButton>
      <p className="app-toolbar-panel__notice">
        <Info aria-hidden="true" size={14} />
        Input manual menunggu endpoint create record dari backend.
      </p>
    </PanelLayout>
  );
}

AddDataPanel.propTypes = {
  onImportExcel: PropTypes.func,
};

function CalendarPanel({ filters, onApply, periodOptions }) {
  const [draft, setDraft] = useState({
    endDate: filters.endDate,
    period: filters.period,
    startDate: filters.startDate,
  });

  const handlePeriodChange = (event) => {
    const period = event.target.value;
    const selectedPeriod = periodOptions.find((option) => option.value === period);
    setDraft((current) => ({
      ...current,
      endDate: selectedPeriod?.endDate || "",
      period,
      startDate: selectedPeriod?.startDate || "",
    }));
  };

  const hasInvalidRange = Boolean(
    draft.startDate && draft.endDate && draft.startDate > draft.endDate,
  );

  return (
    <PanelLayout title="Periode Data" description="Pilih periode laporan atau rentang tanggal khusus.">
      <label className="app-toolbar-panel__field">
        <span>Periode laporan</span>
        <select value={draft.period} onChange={handlePeriodChange}>
          <option value="all">Semua periode</option>
          {periodOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>
      <label className="app-toolbar-panel__field">
        <span>Tanggal mulai</span>
        <input
          className="app-toolbar-panel__date"
          type="date"
          value={draft.startDate}
          onChange={(event) =>
            setDraft((current) => ({ ...current, startDate: event.target.value }))
          }
        />
      </label>
      <label className="app-toolbar-panel__field">
        <span>Tanggal selesai</span>
        <input
          className="app-toolbar-panel__date"
          type="date"
          value={draft.endDate}
          onChange={(event) =>
            setDraft((current) => ({ ...current, endDate: event.target.value }))
          }
        />
      </label>
      {hasInvalidRange && (
        <p className="app-toolbar-panel__validation" role="alert">
          Tanggal selesai tidak boleh sebelum tanggal mulai.
        </p>
      )}
      <PanelButton disabled={hasInvalidRange} onClick={() => onApply(draft)}>
        Terapkan Periode
      </PanelButton>
    </PanelLayout>
  );
}

CalendarPanel.propTypes = {
  filters: PropTypes.object.isRequired,
  onApply: PropTypes.func.isRequired,
  periodOptions: PropTypes.arrayOf(PropTypes.object).isRequired,
};

function SelectField({ label, onChange, options, value }) {
  return (
    <label className="app-toolbar-panel__field">
      <span>{label}</span>
      <select value={value} onChange={onChange}>
        <option value="all">Semua</option>
        {options.map((option) => (
          <option key={option} value={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

SelectField.propTypes = {
  label: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  options: PropTypes.arrayOf(PropTypes.string).isRequired,
  value: PropTypes.string.isRequired,
};

function FilterPanel({ filters, onApply, options }) {
  const [draft, setDraft] = useState({
    accountName: filters.accountName,
    department: filters.department,
    pic: filters.pic,
  });
  const updateDraft = (field) => (event) =>
    setDraft((current) => ({ ...current, [field]: event.target.value }));

  return (
    <PanelLayout title="Filter Data" description="Saring record berdasarkan atribut data yang tersedia.">
      <SelectField label="Departemen" onChange={updateDraft("department")} options={options.departments} value={draft.department} />
      <SelectField label="PIC" onChange={updateDraft("pic")} options={options.pics} value={draft.pic} />
      <SelectField label="Nama akun" onChange={updateDraft("accountName")} options={options.accountNames} value={draft.accountName} />
      <PanelButton onClick={() => onApply(draft)}>Terapkan Filter</PanelButton>
    </PanelLayout>
  );
}

FilterPanel.propTypes = {
  filters: PropTypes.object.isRequired,
  onApply: PropTypes.func.isRequired,
  options: PropTypes.object.isRequired,
};

const layerOptions = [
  ["identity", "Identitas & periode"],
  ["account", "Informasi akun"],
  ["transaction", "Nilai transaksi"],
  ["reference", "Nomor referensi"],
];

function LayerPanel({ layers, onToggle }) {
  return (
    <PanelLayout title="Lapisan Data" description="Atur kelompok kolom yang terlihat pada tabel.">
      <div className="app-toolbar-panel__options">
        {layerOptions.map(([id, label]) => (
          <label className="app-toolbar-panel__toggle-row" key={id}>
            <span>{label}</span>
            <input type="checkbox" checked={layers[id]} onChange={() => onToggle(id)} />
            <span className="app-toolbar-panel__toggle" aria-hidden="true" />
          </label>
        ))}
      </div>
    </PanelLayout>
  );
}

LayerPanel.propTypes = {
  layers: PropTypes.object.isRequired,
  onToggle: PropTypes.func.isRequired,
};

const viewOptions = [
  ["table", "Tabel"],
  ["chart", "Grafik"],
  ["pivot", "Pivot"],
];

function ViewPanel({ onChange, value }) {
  return (
    <PanelLayout title="Tampilan Data" description="Pilih cara data dirangkum dan ditampilkan.">
      <div className="app-toolbar-panel__view-options">
        {viewOptions.map(([optionValue, label]) => (
          <label className="app-toolbar-panel__radio-row" key={optionValue}>
            <input
              type="radio"
              name="data-view"
              value={optionValue}
              checked={value === optionValue}
              onChange={(event) => onChange(event.target.value)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </PanelLayout>
  );
}

ViewPanel.propTypes = {
  onChange: PropTypes.func.isRequired,
  value: PropTypes.string.isRequired,
};

function AppToolbarPanel({ activeItem, controls, onImportExcel }) {
  switch (activeItem) {
    case "add":
      return <AddDataPanel onImportExcel={onImportExcel} />;
    case "calendar":
      return <CalendarPanel filters={controls.filters} onApply={controls.onApplyPeriod} periodOptions={controls.options.periods} />;
    case "filter":
      return <FilterPanel filters={controls.filters} onApply={controls.onApplyFilters} options={controls.options} />;
    case "layer":
      return <LayerPanel layers={controls.layers} onToggle={controls.onToggleLayer} />;
    case "view":
      return <ViewPanel onChange={controls.onViewModeChange} value={controls.viewMode} />;
    default:
      return null;
  }
}

AppToolbarPanel.propTypes = {
  activeItem: PropTypes.string,
  controls: PropTypes.object.isRequired,
  onImportExcel: PropTypes.func,
};

export default AppToolbarPanel;
