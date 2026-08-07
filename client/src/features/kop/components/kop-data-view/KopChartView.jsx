import { useMemo } from "react";
import PropTypes from "prop-types";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Title,
  Tooltip,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const compactNumberFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 1,
  notation: "compact",
});

function formatCompactNumber(value) {
  return compactNumberFormatter.format(value);
}

const chartOptions = {
  maintainAspectRatio: false,
  plugins: {
    legend: { position: "bottom" },
    title: { display: false },
  },
  responsive: true,
  scales: {
    x: { grid: { display: false } },
    y: {
      beginAtZero: true,
      ticks: {
        callback: formatCompactNumber,
      },
    },
  },
};

function createChartData(data) {
  const totalsByDepartment = {};

  data.forEach((record) => {
    const department = record.department;

    if (!totalsByDepartment[department]) {
      totalsByDepartment[department] = { credit: 0, debit: 0 };
    }

    totalsByDepartment[department].debit += record.debit;
    totalsByDepartment[department].credit += record.credit;
  });

  const departments = Object.keys(totalsByDepartment);

  return {
    datasets: [
      {
        backgroundColor: "rgba(17, 122, 66, 0.78)",
        borderRadius: 5,
        data: departments.map(
          (department) => totalsByDepartment[department].debit,
        ),
        label: "Debet",
      },
      {
        backgroundColor: "rgba(218, 145, 45, 0.72)",
        borderRadius: 5,
        data: departments.map(
          (department) => totalsByDepartment[department].credit,
        ),
        label: "Kredit",
      },
    ],
    labels: departments,
  };
}

function KopChartView({ data }) {
  const chartData = useMemo(() => {
    return createChartData(data);
  }, [data]);

  if (data.length === 0) {
    return <div className="kop-data-empty-view">Tidak ada data untuk divisualisasikan.</div>;
  }

  return (
    <div className="kop-chart-view" aria-label="Grafik debet dan kredit per departemen">
      <Bar data={chartData} options={chartOptions} />
    </div>
  );
}

KopChartView.propTypes = {
  data: PropTypes.arrayOf(PropTypes.object).isRequired,
};

export default KopChartView;
