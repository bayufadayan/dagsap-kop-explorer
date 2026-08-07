import PanelLayout from "./PanelLayout";

const viewOptions = [
  ["table", "Tabel"],
  ["chart", "Grafik"],
  ["pivot", "Pivot"],
];

function ViewPanel({ onChange, value }) {
  return (
    <PanelLayout
      title="Tampilan Data"
      description="Pilih cara data dirangkum dan ditampilkan."
    >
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

export default ViewPanel;
