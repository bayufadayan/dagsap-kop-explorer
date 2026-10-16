import api from "../../../api/client";

export async function getRollbackBatches() {
  const response = await api.get("/imports/rollback/batches");
  return response.data.data;
}

export async function getRollbackPreview(batchId) {
  const response = await api.get(`/imports/${batchId}/rollback-preview`);
  return response.data.data;
}

export async function performBatchRollback(batchId, payload) {
  const response = await api.post(`/imports/${batchId}/rollback`, payload);
  return response.data.data;
}
