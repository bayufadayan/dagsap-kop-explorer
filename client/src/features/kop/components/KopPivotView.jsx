import { useMemo } from "react";
import PropTypes from "prop-types";

const currencyFormatter = new Intl.NumberFormat("id-ID", {
  currency: "IDR",
  maximumFractionDigits: 0,
  style: "currency",
});

function KopPivotView({ data }) {
  const rows = useMemo(() => {
    const totals = new Map();
    data.forEach((record) => {
      const current = totals.get(record.department) || {
        balance: 0,
        credit: 0,
        debit: 0,
        records: 0,
      };
      current.balance += record.balance;
      current.credit += record.credit;
      current.debit += record.debit;
      current.records += 1;
      totals.set(record.department, current);
    });
    return [...totals.entries()].sort(([left], [right]) =>
      left.localeCompare(right, "id"),
    );
  }, [data]);

  if (rows.length === 0) {
    return <div className="kop-data-empty-view">Tidak ada data untuk diringkas.</div>;
  }

  return (
    <div className="kop-pivot-view">
      <table>
        <thead>
          <tr>
            <th>Departemen</th>
            <th>Jumlah Record</th>
            <th>Debet</th>
            <th>Kredit</th>
            <th>Saldo</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([department, totals]) => (
            <tr key={department}>
              <td>{department}</td>
              <td>{totals.records}</td>
              <td>{currencyFormatter.format(totals.debit)}</td>
              <td>{currencyFormatter.format(totals.credit)}</td>
              <td>{currencyFormatter.format(totals.balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

KopPivotView.propTypes = {
  data: PropTypes.arrayOf(PropTypes.object).isRequired,
};

export default KopPivotView;
