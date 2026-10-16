import api from "../../../api/client";

export async function getShareLinks() {
  const response = await api.get("/shares");
  return response.data.data;
}

export async function createShareLink(data) {
  const response = await api.post("/shares", data);
  return response.data.data;
}

export async function revokeShareLink(id, reason) {
  const response = await api.post(`/shares/${id}/revoke`, { reason });
  return response.data.data;
}

export async function rotateShareLink(id, reason) {
  const response = await api.post(`/shares/${id}/rotate`, { reason });
  return response.data.data;
}

export async function getShareAudit(id) {
  const response = await api.get(`/shares/${id}/audit`);
  return response.data.data;
}

export async function getShareContext() {
  const response = await api.get("/access/context");
  return response.data.data;
}
