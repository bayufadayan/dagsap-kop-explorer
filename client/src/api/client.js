import axios from "axios";

import { shouldDiscardPrivateResponse } from "../features/auth/lockPrivacy.js";
import { useAuthStore } from "../stores/useAuthStore.js";

const api = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL || "/api/v1",
  withCredentials: true,
});
let csrfToken = null;
let refreshPromise = null;
let lockGeneration = 0;

export function noteSessionUnlocked() {
  lockGeneration += 1;
}

export function getLockStatus({ recordLock = true } = {}) {
  const request = () => api.get("/auth/lock-status", { params: { record: String(recordLock) } });
  return navigator.locks ? navigator.locks.request("kop-session-refresh", request) : request();
}

export async function prepareCsrf() {
  const response = await api.get("/auth/csrf");
  csrfToken = response.data.data.csrf_token;
}

api.interceptors.request.use((config) => {
  config._lockGeneration = lockGeneration;
  config._privacyEpoch ??= useAuthStore.getState().lockEpoch;
  const { locked, lockEpoch } = useAuthStore.getState();
  if (shouldDiscardPrivateResponse(config.url, locked, lockEpoch, config._privacyEpoch)) {
    return Promise.reject(new axios.CanceledError("Permintaan dibatalkan saat layar terkunci"));
  }
  if (csrfToken && !["get", "head", "options"].includes(config.method?.toLowerCase())) {
    config.headers["X-CSRF-Token"] = csrfToken;
  }
  return config;
});
api.interceptors.response.use((response) => {
  const { locked, lockEpoch } = useAuthStore.getState();
  if (shouldDiscardPrivateResponse(response.config.url, locked, lockEpoch, response.config._privacyEpoch)) {
    return Promise.reject(new axios.CanceledError("Respons dibuang setelah layar terkunci"));
  }
  return response;
}, async (error) => {
  const request = error.config;
  const { locked, lockEpoch } = useAuthStore.getState();
  if (request && shouldDiscardPrivateResponse(request.url, locked, lockEpoch, request._privacyEpoch)) {
    return Promise.reject(new axios.CanceledError("Respons dibuang setelah layar terkunci"));
  }
  if (error.response?.status === 423 && error.response?.data?.error?.code === "SESSION_LOCKED") {
    if (request?._lockGeneration === lockGeneration) window.dispatchEvent(new Event("kop-session-locked"));
    return Promise.reject(error);
  }
  if (
    error.response?.status !== 401 ||
    !request ||
    request._retried ||
    ["/auth/login", "/auth/refresh", "/auth/lock-status", "/auth/activity", "/auth/unlock", "/access/redeem"].includes(request.url)
  ) {
    return Promise.reject(error);
  }
  request._retried = true;
  try {
    const refresh = () => api.post("/auth/refresh");
    refreshPromise ||= (navigator.locks ? navigator.locks.request("kop-session-refresh", refresh) : refresh()).finally(() => {
      refreshPromise = null;
    });
    await refreshPromise;
    return api(request);
  } catch (refreshError) {
    if (refreshError.response?.data?.error?.code === "SESSION_LOCKED") {
      return Promise.reject(refreshError);
    }
    return Promise.reject(error);
  }
});
export default api;
