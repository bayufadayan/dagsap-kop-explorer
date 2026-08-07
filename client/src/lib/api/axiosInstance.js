import axios from "axios";

export const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api",
  timeout: 30_000,
  withCredentials: true,
  headers: {
    "ngrok-skip-browser-warning": "true",
  },
});

export const getApiErrorMessage = (error) => {
  if (!axios.isAxiosError(error)) {
    return error.message || "Terjadi kesalahan pada aplikasi.";
  }

  if (error.code === "ECONNABORTED") {
    return "Server membutuhkan waktu terlalu lama untuk merespons.";
  }

  if (!error.response) {
    return "Tidak dapat terhubung ke server. Pastikan backend sedang berjalan.";
  }

  return error.response.data?.message || "Terjadi kesalahan saat memproses permintaan.";
};

export const unwrapApiResponse = (response) => response.data.data;
