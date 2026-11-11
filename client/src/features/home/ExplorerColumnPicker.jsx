import "./ExplorerColumnPicker.css";

export default function ExplorerColumnPicker({ columns, selected, onChange }) {
  return (
    <div className="explorer-column-picker">
      <p>Minimal satu kolom tetap ditampilkan.</p>
      <div className="workspace-columns">
        {columns.map((column) => (
          <label key={column.key}>
            <input
              type="checkbox"
              checked={selected.includes(column.key)}
              disabled={selected.length === 1 && selected.includes(column.key)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...selected, column.key]
                    : selected.filter((key) => key !== column.key),
                )
              }
            />
            {column.label}
          </label>
        ))}
      </div>
    </div>
  );
}
