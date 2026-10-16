import api from "../../../api/client";

export async function getSavedViews() {
  const response = await api.get("/views");
  return response.data.data;
}

export async function createSavedView(payload) {
  const response = await api.post("/views", payload);
  return response.data.data;
}

export async function updateSavedView(id, payload) {
  const response = await api.patch(`/views/${id}`, payload);
  return response.data.data;
}

export async function deleteSavedView(id, expectedVersion) {
  const response = await api.post(`/views/${id}/delete`, { expected_version: expectedVersion });
  return response.data.data;
}
