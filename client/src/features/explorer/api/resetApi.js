import api from "../../../api/client";

export async function getResetOptions() {
  const response = await api.get("/transactions/reset/options");
  return response.data.data;
}
export async function previewTransactionReset(scope) {
  const response = await api.post("/transactions/reset/preview", scope);
  return response.data.data;
}
export async function executeTransactionReset(input) {
  const response = await api.post("/transactions/reset/execute", input);
  return response.data.data;
}
export async function getTransactionResetAudit(query) {
  const response = await api.get("/transactions/reset/audit", { params: query });
  return response.data.data;
}
