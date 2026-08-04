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
        callback: (value) =>
          new Intl.NumberFormat("id-ID", {
            notation: "compact",
            maximumFractionDigits: 1,
          }).format(value),
      },
    },
  },
};

function KopChartView({ data }) {
  const chartData = useMemo(() => {
    const totals = new Map();
    data.forEach((record) => {
      const current = totals.get(record.department) || { credit: 0, debit: 0 };
      current.debit += record.debit;
      current.credit += record.credit;
      totals.set(record.department, current);
    });

    return {
      datasets: [
        {
          backgroundColor: "rgba(17, 122, 66, 0.78)",
          borderRadius: 5,
          data: [...totals.values()].map(({ debit }) => debit),
          label: "Debet",
        },
        {
          backgroundColor: "rgba(218, 145, 45, 0.72)",
          borderRadius: 5,
          data: [...totals.values()].map(({ credit }) => credit),
          label: "Kredit",
        },
      ],
      labels: [...totals.keys()],
    };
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
