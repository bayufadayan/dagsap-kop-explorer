export default function DateRangeFields({ dates, onChange }) {
  const invalid = Boolean(dates.date_from && dates.date_to && dates.date_from > dates.date_to);
  return (
    <>
      <label>
        <span>Tanggal dari</span>
        <input
          type="date"
          value={dates.date_from}
          aria-invalid={invalid}
          aria-describedby={invalid ? "filter-date-error" : undefined}
          onChange={(event) => onChange("date_from", event.target.value)}
        />
      </label>
      <label>
        <span>Tanggal sampai</span>
        <input
          type="date"
          value={dates.date_to}
          aria-invalid={invalid}
          aria-describedby={invalid ? "filter-date-error" : undefined}
          onChange={(event) => onChange("date_to", event.target.value)}
        />
      </label>
      {invalid && (
        <p id="filter-date-error" className="filter-date-error" role="alert">
          Tanggal sampai harus sama atau setelah tanggal dari. Filter tanggal sebelumnya masih
          berlaku.
        </p>
      )}
    </>
  );
}
