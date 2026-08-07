import PanelLayout from "./PanelLayout";

const layerOptions = [
  ["identity", "Identitas & periode"],
  ["account", "Informasi akun"],
  ["transaction", "Nilai transaksi"],
  ["reference", "Nomor referensi"],
];

function LayerPanel({ layers, onToggle }) {
  return (
    <PanelLayout
      title="Lapisan Data"
      description="Atur kelompok kolom yang terlihat pada tabel."
    >
      <div className="app-toolbar-panel__options">
        {layerOptions.map(([id, label]) => (
          <label className="app-toolbar-panel__toggle-row" key={id}>
            <span>{label}</span>
            <input
              type="checkbox"
              checked={layers[id]}
              onChange={() => onToggle(id)}
            />
            <span className="app-toolbar-panel__toggle" aria-hidden="true" />
          </label>
        ))}
      </div>
    </PanelLayout>
  );
}

export default LayerPanel;
