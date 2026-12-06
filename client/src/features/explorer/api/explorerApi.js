import api from "../../../api/client";

export async function getReports(params = {}) {
  const response = await api.get("/reports", { params });
  return response.data.data;
}

export async function getExplorerOptions(params = {}) {
  const response = await api.get("/explorer/options", { params });
  return response.data.data;
}

export async function getExplorerSummary(params = {}) {
  const response = await api.get("/explorer/summary", { params });
  return response.data.data;
}

export async function getExplorerChart(params = {}) {
  const response = await api.get("/explorer/chart", { params });
  return response.data.data;
}

export async function getExplorerPivot(params = {}) {
  const response = await api.get("/explorer/pivot", { params });
  return response.data.data;
}

export async function getExplorerPivotDetails(params = {}) {
  const response = await api.get("/explorer/pivot/details", { params });
  return response.data.data;
}

export async function getTransactions(params = {}) {
  const response = await api.get("/transactions", { params });
  return { rows: response.data.data, pagination: response.data.meta };
}

export async function getTransactionDetail(id) {
  const response = await api.get(`/transactions/${id}`);
  return response.data.data;
}

export async function getTransactionPosition(id, params = {}) {
  const response = await api.get(`/transactions/${id}/position`, { params });
  return response.data.data;
}

export async function updateTransaction(id, payload) {
  const response = await api.patch(`/transactions/${id}`, payload);
  return response.data.data;
}

export async function createTransactions(payload) {
  const response = await api.post("/transactions/manual/commit", payload);
  return response.data.data;
}

export async function validateManualTransactions(payload) {
  const response = await api.post("/transactions/manual/validate", payload);
  return response.data.data;
}

export async function getTransactionRevisions(id, params = {}) {
  const response = await api.get(`/transactions/${id}/revisions`, { params });
  return { rows: response.data.data, pagination: response.data.meta };
}

export async function deleteTransaction(id, payload) {
  const response = await api.post(`/transactions/${id}/delete`, payload);
  return response.data.data;
}

export async function getDeletedTransactions(params = {}) {
  const response = await api.get("/transactions/trash/list", { params });
  return { rows: response.data.data, pagination: response.data.meta };
}

export async function restoreDeletedTransaction(id, payload) {
  const response = await api.post(`/transactions/${id}/restore`, payload);
  return response.data.data;
}

// Fetch as Blob with the same cookie/session and backend-enforced filters as Explorer.
// Keep the download in the direct click flow; URL tokens are never placed in links.
export async function downloadExplorerExcel(params = {}) {
  const response = await api.get("/explorer/export", { params, responseType: "blob" });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Kas_Operasional_DEE_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}
