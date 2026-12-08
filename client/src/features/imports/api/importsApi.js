import api from "../../../api/client";

export async function prepareOfficialImport(file, configuration) {
  const form = new FormData();
  form.append("file", file);
  form.append("report_year", String(configuration.year));
  form.append("report_month", String(configuration.month));
  form.append("sheet_name", configuration.sheetName);
  form.append("header_row", String(configuration.headerRow));
  form.append("asal_kop", configuration.asalKop);
  form.append("depo_overrides", JSON.stringify(configuration.depoOverrides || []));
  form.append(
    "column_mapping",
    JSON.stringify(
      Object.fromEntries(Object.entries(configuration.mapping).filter(([, value]) => value)),
    ),
  );
  form.append("manual_rows", JSON.stringify(configuration.manualRows || []));
  form.append("row_adjustments", JSON.stringify(configuration.rowAdjustments || {}));
  const response = await api.post("/imports/prepare", form);
  return response.data.data;
}

export async function getOfficialImportRows(batchId, page = 1, limit = 50, filter = "all", issue) {
  const response = await api.get(`/imports/${batchId}/rows`, {
    params: { page, limit, filter, ...(issue ? { issue } : {}) },
  });
  return { rows: response.data.data, pagination: response.data.meta };
}

export async function cancelOfficialImport(batchId) {
  const response = await api.post(`/imports/${batchId}/cancel`);
  return response.data.data;
}

export async function getOfficialImportReview(batchId) {
  const response = await api.get(`/imports/${batchId}/review`);
  return response.data.data;
}

export async function commitOfficialImport(batchId, payload) {
  const response = await api.post(`/imports/${batchId}/commit`, payload);
  return response.data.data;
}

export async function previewOfficialImport(batchId, payload) {
  const response = await api.post(`/imports/${batchId}/preview`, payload);
  return response.data.data;
}

export async function getImportHistory({ page, limit, search, asal_kop, period, status }) {
  const response = await api.get('/imports/history', {
    params: {
      page,
      limit,
      search,
      ...(asal_kop ? { asal_kop } : {}),
      ...(period ? { period } : {}),
      status,
    },
  });
  return response.data.data;
}
