import "./OriginPeriodSelector.css";

export default function OriginPeriodSelector({ year, months, years, onChange }) {
  const names = ["JAN", "FEB", "MAR", "APR", "MEI", "JUN", "JUL", "AGT", "SEP", "OKT", "NOV", "DES"];
  return (
    <section className="origin-period" aria-label="Tahun dan bulan laporan">
      <select aria-label="Tahun laporan" value={year} onChange={(event) => onChange(event.target.value, months)}>
        <option value="">Semua tahun</option>
        {year && !years.some((item) => String(item) === year) && <option value={year}>{year}</option>}
        {years.map((item) => <option key={item} value={item}>{item}</option>)}
      </select>
      <div className="origin-period-months" role="group" aria-label="Bulan laporan">
        <button type="button" aria-pressed={months.length === 0} onClick={() => onChange(year, [])}>Semua</button>
        {names.map((name, index) => {
          const month = index + 1;
          return <button key={name} type="button" aria-pressed={months.includes(month)} onClick={() => {
            const next = months.includes(month) ? months.filter((value) => value !== month) : [...months, month].sort((a, b) => a - b);
            onChange(year, next.length === 12 ? [] : next);
          }}>{name}</button>;
        })}
      </div>
    </section>
  );
}
