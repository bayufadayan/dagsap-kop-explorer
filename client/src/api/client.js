import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  withCredentials: true,
});
let csrfToken = null;
let refreshPromise = null;

export async function prepareCsrf() {
  const response = await api.get("/auth/csrf");
  csrfToken = response.data.data.csrf_token;
}

api.interceptors.request.use((config) => {
  if (csrfToken && !["get", "head", "options"].includes(config.method?.toLowerCase())) {
    config.headers["X-CSRF-Token"] = csrfToken;
  }
  return config;
});
api.interceptors.response.use(undefined, async (error) => {
  const request = error.config;
  if (
    error.response?.status !== 401 ||
    !request ||
    request._retried ||
    ["/auth/login", "/auth/refresh", "/access/redeem"].includes(request.url)
  ) {
    return Promise.reject(error);
  }
  request._retried = true;
  try {
    refreshPromise ||= api.post("/auth/refresh").finally(() => {
      refreshPromise = null;
    });
    await refreshPromise;
    return api(request);
  } catch {
    return Promise.reject(error);
  }
});
export default api;
