import "bootstrap/dist/css/bootstrap.min.css";
import "../src/styles/global.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";

import api from "../src/api/client";
import KasbonPage from "../src/features/kasbon/KasbonPage";

const row = { id: "test-kasbon", transaction_id: "test-transaction", version: 1, sequence: 1, number: "2610001", pic_name: "Wahyu", department_name: "Driver", asal_kop: "Madiun", description: "Solar distribusi", transaction_date: "2026-09-29", amount: "150000.00", realized_at: null, reference_no: null, realized_amount: null };
api.defaults.adapter = async (config) => {
  if (config.method === "post") {
    const payload = JSON.parse(config.data);
    Object.assign(row, { realized_at: payload.realized_at, realized_amount: payload.amount, reference_no: payload.reference_no, version: row.version + 1 });
  }
  return { data: { data: { rows: [row], total: 1 } }, status: 200, statusText: "OK", headers: {}, config };
};
createRoot(document.getElementById("root")).render(<QueryClientProvider client={new QueryClient()}><KasbonPage user={{ permissions: ["explorer.view", "transactions.edit"] }} /></QueryClientProvider>);
