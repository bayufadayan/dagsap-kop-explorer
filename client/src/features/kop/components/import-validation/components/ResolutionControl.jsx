import { useState } from "react";

import { RESOLUTION_OPTIONS } from "../../../constants/importValidation";
import {
  getDefaultResolution,
  runUiAction,
} from "../../../utils/importValidationUtils";

function ResolutionControl({ isBusy, onResolve, row }) {
  const initialResolution = getDefaultResolution(row);
  const [action, setAction] = useState(initialResolution.action);
  const [targetId, setTargetId] = useState(initialResolution.targetId || "");
  const matchedIds = row.matchedRecordIds || [];
  const requiresTarget =
    action === "make_revision" ||
    (action === "replace" && matchedIds.length > 1);

  const submitResolution = () => {
    const resolution = { action };

    if (requiresTarget) {
      resolution.targetId = targetId;
    }

    return onResolve(row.id, resolution);
  };

  return (
    <div className="classification-resolution">
      <select
        aria-label={`Tindakan untuk baris ${row.excelRowNumber}`}
        disabled={isBusy}
        value={action}
        onChange={(event) => setAction(event.target.value)}
      >
        {RESOLUTION_OPTIONS[row.classification].map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      {requiresTarget && (
        <select
          aria-label={`Target record untuk baris ${row.excelRowNumber}`}
          disabled={isBusy}
          value={targetId}
          onChange={(event) => setTargetId(event.target.value)}
        >
          <option value="">Pilih target</option>
          {matchedIds.map((id, index) => (
            <option key={id} value={id}>
              Kandidat {index + 1}
            </option>
          ))}
        </select>
      )}
      <button
        disabled={isBusy || (requiresTarget && !targetId)}
        type="button"
        onClick={() => runUiAction(submitResolution)}
      >
        Konfirmasi
      </button>
    </div>
  );
}

export default ResolutionControl;
