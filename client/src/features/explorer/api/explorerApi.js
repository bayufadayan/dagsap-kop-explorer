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

export async function getTransactions(params = {}) {
  const response = await api.get("/transactions", { params });
  return { rows: response.data.data, pagination: response.data.meta };
}

export async function getTransactionDetail(id) {
  const response = await api.get(`/transactions/${id}`);
  return response.data.data;
}

export async function updateTransaction(id, payload) {
  const response = await api.patch(`/transactions/${id}`, payload);
  return response.data.data;
}

export async function getTransactionRevisions(id, params = {}) {
  const response = await api.get(`/transactions/${id}/revisions`, { params });
  return { rows: response.data.data, pagination: response.data.meta };
}
