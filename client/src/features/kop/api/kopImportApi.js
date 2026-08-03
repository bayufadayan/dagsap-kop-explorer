import apiClient, { unwrapApiResponse } from "./apiClient";

const importPath = (sessionId, suffix = "") =>
  `/kop-imports/${sessionId}${suffix}`;

export const uploadKopFile = async (file) => {
  const formData = new FormData();
  formData.append("file", file);

  return unwrapApiResponse(
    await apiClient.post("/kop-imports/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  );
};

export const updateKopImportStructure = async (sessionId, selection) =>
  unwrapApiResponse(
    await apiClient.patch(importPath(sessionId, "/structure"), selection),
  );

export const getKopImportPreviewPage = async (
  sessionId,
  page = 1,
  limit = 100,
) =>
  unwrapApiResponse(
    await apiClient.get(importPath(sessionId, "/preview"), {
      params: { page, limit },
    }),
  );

export const getAllKopImportRows = async (sessionId) => {
  const firstPage = await getKopImportPreviewPage(sessionId);
  const rows = [...firstPage.rows];

  for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
    const nextPage = await getKopImportPreviewPage(sessionId, page);
    rows.push(...nextPage.rows);
  }

  return { ...firstPage, rows };
};

export const validateKopImportData = async (sessionId) =>
  unwrapApiResponse(
    await apiClient.post(importPath(sessionId, "/validate-data")),
  );

export const updateKopImportRow = async (sessionId, rowId, changes) =>
  unwrapApiResponse(
    await apiClient.patch(importPath(sessionId, `/rows/${rowId}`), changes),
  );

export const removeKopImportRow = async (sessionId, rowId) =>
  unwrapApiResponse(
    await apiClient.delete(importPath(sessionId, `/rows/${rowId}`)),
  );

export const revalidateKopImport = async (sessionId) =>
  unwrapApiResponse(
    await apiClient.post(importPath(sessionId, "/revalidate")),
  );

export const resolveKopImportRow = async (
  sessionId,
  rowId,
  resolution,
) =>
  unwrapApiResponse(
    await apiClient.patch(
      importPath(sessionId, `/rows/${rowId}/resolution`),
      resolution,
    ),
  );

export const commitKopImport = async (sessionId) =>
  unwrapApiResponse(
    await apiClient.post(importPath(sessionId, "/commit")),
  );

export const cancelKopImport = async (sessionId) =>
  unwrapApiResponse(await apiClient.delete(importPath(sessionId)));
