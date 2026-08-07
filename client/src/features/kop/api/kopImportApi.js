import { axiosInstance, unwrapApiResponse } from "@/lib/api/axiosInstance";

const importPath = (sessionId, suffix = "") => `/kop-imports/${sessionId}${suffix}`;

export const uploadKopFile = async (file) => {
  const formData = new FormData();
  formData.append("file", file);

  return unwrapApiResponse(
    await axiosInstance.post("/kop-imports/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  );
};

export const updateKopImportStructure = async (sessionId, selection) => {
  return unwrapApiResponse(
    await axiosInstance.patch(importPath(sessionId, "/structure"), selection),
  );
};

export const getKopImportPreviewPage = async (sessionId, page = 1, limit = 100) => {
  return unwrapApiResponse(
    await axiosInstance.get(importPath(sessionId, "/preview"), {
      params: { page, limit },
    }),
  );
};

export const getAllKopImportRows = async (sessionId) => {
  const firstPage = await getKopImportPreviewPage(sessionId);
  const rows = [...firstPage.rows];

  for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
    const nextPage = await getKopImportPreviewPage(sessionId, page);
    rows.push(...nextPage.rows);
  }

  return { ...firstPage, rows };
};

export const validateKopImportData = async (sessionId) => {
  return unwrapApiResponse(
    await axiosInstance.post(importPath(sessionId, "/validate-data")),
  );
};

export const updateKopImportRow = async (sessionId, rowId, changes) => {
  return unwrapApiResponse(
    await axiosInstance.patch(importPath(sessionId, `/rows/${rowId}`), changes),
  );
};

export const removeKopImportRow = async (sessionId, rowId) => {
  return unwrapApiResponse(
    await axiosInstance.delete(importPath(sessionId, `/rows/${rowId}`)),
  );
};

export const revalidateKopImport = async (sessionId) => {
  return unwrapApiResponse(
    await axiosInstance.post(importPath(sessionId, "/revalidate")),
  );
};

export const resolveKopImportRow = async (sessionId, rowId, resolution) => {
  return unwrapApiResponse(
    await axiosInstance.patch(importPath(sessionId, `/rows/${rowId}/resolution`), resolution),
  );
};

export const commitKopImport = async (sessionId) => {
  return unwrapApiResponse(
    await axiosInstance.post(importPath(sessionId, "/commit")),
  );
};

export const cancelKopImport = async (sessionId) => {
  return unwrapApiResponse(await axiosInstance.delete(importPath(sessionId)));
};
