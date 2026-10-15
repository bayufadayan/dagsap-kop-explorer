import { KOP_IMPORT_COLUMNS } from "../../../constants/importValidation";
import {
  formatValue,
  getRowData,
} from "../../../utils/importValidationUtils";

function PreviewTable({ rows }) {
  const visibleRows = rows.slice(0, 8);

  return (
    <div className="import-preview">
      <div className="import-preview__info">
        <span>
          Menampilkan {visibleRows.length} dari {rows.length} record
        </span>
        <span>Geser horizontal untuk melihat kolom lainnya →</span>
      </div>
      <div className="import-preview__viewport">
        <table>
          <thead>
            <tr>
              {KOP_IMPORT_COLUMNS.map(([, label]) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => {
              const rowData = getRowData(row);

              return (
                <tr key={row.id}>
                  {KOP_IMPORT_COLUMNS.map(([field]) => (
                    <td key={field} title={formatValue(rowData[field])}>
                      {formatValue(rowData[field])}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default PreviewTable;
