import { useState } from "react";
import { AlertCircle, Trash2 } from "lucide-react";

import { KOP_IMPORT_COLUMNS } from "../../../constants/importValidation";
import {
  formatValue,
  runUiAction,
} from "../../../utils/importValidationUtils";

function InvalidRow({ isBusy, onRemove, onSave, row }) {
  const rowData = row.rawData || {};
  const errors = row.validationErrors || [];
  const errorFields = new Set(errors.map(({ field }) => field));
  const [draft, setDraft] = useState(rowData);

  const saveChanges = () => {
    const changes = Object.fromEntries(
      errors.map(({ field }) => [field, draft[field] ?? null]),
    );
    runUiAction(() => onSave(row.id, changes));
  };

  return (
    <tr>
      <td>{row.excelRowNumber}</td>
      {KOP_IMPORT_COLUMNS.map(([field]) => (
        <td key={field}>
          {errorFields.has(field) ? (
            <input
              className="validation-table__invalid-input"
              aria-label={`Perbaiki ${field} baris ${row.excelRowNumber}`}
              value={draft[field] ?? ""}
              onChange={(event) =>
                setDraft((currentDraft) => ({
                  ...currentDraft,
                  [field]: event.target.value,
                }))
              }
            />
          ) : (
            formatValue(rowData[field])
          )}
        </td>
      ))}
      <td className="validation-table__problem">
        <AlertCircle size={15} />
        {errors.map(({ message }) => message).join("; ")}
      </td>
      <td className="validation-table__actions">
        <button type="button" disabled={isBusy} onClick={saveChanges}>
          Simpan
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => runUiAction(() => onRemove(row.id))}
        >
          <Trash2 aria-hidden="true" size={14} />
        </button>
      </td>
    </tr>
  );
}

export default InvalidRow;
