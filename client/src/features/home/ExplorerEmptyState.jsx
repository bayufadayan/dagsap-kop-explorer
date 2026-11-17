import "./ExplorerEmptyState.css";

import { FileSpreadsheet, Plus } from "lucide-react";

export default function ExplorerEmptyState({ onImport, onCreate, disabled = false, source }) {
  return (
    <section className="explorer-empty-state" aria-label="Mulai eksplorasi Excel">
      <div>
        <h1>
          KOP <span>Explorer</span>
        </h1>
        <p>
          Kas Operasional Pusat (KOP)
          <br />
          {/* Eksplorasi langsung dari browser kamu. */}
        </p>
        <button type="button" className="btn btn-kop" onClick={onImport} disabled={disabled}>
          <FileSpreadsheet size={19} /> Import Excel
        </button>
        {onCreate && (
          <button type="button" className="btn btn-outline-success" onClick={onCreate}>
            <Plus size={19} /> Tambah transaksi
          </button>
        )}
      </div>
      <small>{source}</small>
    </section>
  );
}
