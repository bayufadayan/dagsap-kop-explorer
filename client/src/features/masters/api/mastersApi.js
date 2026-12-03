import api from "../../../api/client";

export async function getMasterData(type, params = {}) {
  const response = await api.get(`/masters/${type}`, { params });
  return { rows: response.data.data, pagination: response.data.meta };
}

export async function createMasterData(type, data) {
  const response = await api.post(`/masters/${type}`, data);
  return response.data.data;
}

export async function updateMasterData(type, id, data) {
  const response = await api.patch(`/masters/${type}/${id}`, data);
  return response.data.data;
}

export async function getMasterRevisions(params = {}) {
  const response = await api.get("/masters/revisions", { params });
  return response.data.data;
}

export async function previewCoaImport(rows) {
  const response = await api.post('/masters/accounts/import/preview', { rows });
  return response.data.data;
}

export async function commitCoaImport(rows) {
  const response = await api.post('/masters/accounts/import/commit', { rows });
  return response.data.data;
}

export async function previewDepartmentImport(rows) {
  const response = await api.post('/masters/depo-cabang/import/preview', { rows });
  return response.data.data;
}
export async function commitDepartmentImport(rows) {
  const response = await api.post('/masters/depo-cabang/import/commit', { rows });
  return response.data.data;
}

export async function previewDivisionImport(rows) {
  const response = await api.post('/masters/departments/import/preview', { rows });
  return response.data.data;
}
export async function commitDivisionImport(rows) {
  const response = await api.post('/masters/departments/import/commit', { rows });
  return response.data.data;
}

export async function previewOriginImport(rows) {
  const response = await api.post('/masters/kop-origins/import/preview', { rows });
  return response.data.data;
}
export async function commitOriginImport(rows) {
  const response = await api.post('/masters/kop-origins/import/commit', { rows });
  return response.data.data;
}

export async function previewMasterReset(type) {
  const response = await api.post('/masters/reset/preview', { type });
  return response.data.data;
}
export async function executeMasterReset(previewId) {
  const response = await api.post('/masters/reset/execute', { preview_id: previewId });
  return response.data.data;
}
