import "./ExplorerEmptyState.css";

import { FileSpreadsheet } from "lucide-react";

export default function ExplorerEmptyState({ onImport, disabled = false, source }) {
  return (
    <section className="explorer-empty-state" aria-label="Mulai eksplorasi Excel">
      <div>
        <h1>
          KOP <span>Explorer</span>
        </h1>
        <p>
          Buka Excel, telusuri transaksi, dan pahami pergerakan kas.
          <br />
          Eksplorasi langsung dari browser kamu.
        </p>
        <button type="button" className="btn btn-kop" onClick={onImport} disabled={disabled}>
          <FileSpreadsheet size={19} /> Import Excel
        </button>
      </div>
      <small>{source}</small>
    </section>
  );
}
