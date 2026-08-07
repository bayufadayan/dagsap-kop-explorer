import { useMemo } from "react";
import PropTypes from "prop-types";

const currencyFormatter = new Intl.NumberFormat("id-ID", {
  currency: "IDR",
  maximumFractionDigits: 0,
  style: "currency",
});

function createPivotRows(data) {
  const totalsByDepartment = {};

  data.forEach((record) => {
    const department = record.department;

    if (!totalsByDepartment[department]) {
      totalsByDepartment[department] = {
        balance: 0,
        credit: 0,
        debit: 0,
        department,
        records: 0,
      };
    }

    totalsByDepartment[department].balance += record.balance;
    totalsByDepartment[department].credit += record.credit;
    totalsByDepartment[department].debit += record.debit;
    totalsByDepartment[department].records += 1;
  });

  const rows = Object.values(totalsByDepartment);

  return rows.sort((firstRow, secondRow) => {
    return firstRow.department.localeCompare(secondRow.department, "id");
  });
}

function KopPivotView({ data }) {
  const rows = useMemo(() => {
    return createPivotRows(data);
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
          {rows.map((row) => (
            <tr key={row.department}>
              <td>{row.department}</td>
              <td>{row.records}</td>
              <td>{currencyFormatter.format(row.debit)}</td>
              <td>{currencyFormatter.format(row.credit)}</td>
              <td>{currencyFormatter.format(row.balance)}</td>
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
