import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getApiErrorMessage } from "../api/apiClient";
import {
  cancelKopImport,
  commitKopImport,
  getAllKopImportRows,
  removeKopImportRow,
  resolveKopImportRow,
  revalidateKopImport,
  updateKopImportRow,
  updateKopImportStructure,
  uploadKopFile,
  validateKopImportData,
} from "../api/kopImportApi";

export const IMPORT_FLOW_STATES = {
  CLASSIFICATION: "classification",
  FINAL_PREVIEW: "final-preview",
  INVALID_DATA: "invalid-data",
  LOADING: "loading",
  MANUAL_SELECTION: "manual-selection",
  PREVIEW: "preview",
  TABLE_ERROR: "table-error",
};

const statusToFlowState = (status) => {
  if (
    [
      "needs_sheet_selection",
      "needs_header_selection",
      "needs_column_mapping",
      "needs_table_boundary",
    ].includes(status)
  ) {
    return IMPORT_FLOW_STATES.TABLE_ERROR;
  }

  if (status === "needs_row_correction") {
    return IMPORT_FLOW_STATES.INVALID_DATA;
  }

  if (status === "needs_resolution") {
    return IMPORT_FLOW_STATES.CLASSIFICATION;
  }

  if (status === "ready_to_commit") {
    return IMPORT_FLOW_STATES.FINAL_PREVIEW;
  }

  return IMPORT_FLOW_STATES.PREVIEW;
};

const requiresPreview = (status) =>
  [
    "structure_validated",
    "needs_row_correction",
    "needs_resolution",
    "ready_to_commit",
  ].includes(status);

function useImportValidationFlow(file) {
  const uploadStartedRef = useRef(false);
  const sessionIdRef = useRef(null);
  const [state, setState] = useState(IMPORT_FLOW_STATES.LOADING);
  const [session, setSession] = useState(null);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [structureAnalysis, setStructureAnalysis] = useState(null);
  const [error, setError] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  const loadRows = useCallback(async (sessionId) => {
    const preview = await getAllKopImportRows(sessionId);
    setRows(preview.rows);
    setSummary(preview.summary);
    return preview.rows;
  }, []);

  const applySessionResponse = useCallback(
    async (response) => {
      sessionIdRef.current = response.sessionId;
      setSession(response);
      setSummary(response.summary);
      setStructureAnalysis((currentAnalysis) =>
        response.structureAnalysis ?? currentAnalysis,
      );
      setState(statusToFlowState(response.status));

      if (requiresPreview(response.status)) {
        await loadRows(response.sessionId);
      }

      return response;
    },
    [loadRows],
  );

  const runRequest = useCallback(async (request) => {
    setIsBusy(true);
    setError(null);

    try {
      return await request();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
      throw requestError;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const beginUpload = useCallback(async () => {
    setState(IMPORT_FLOW_STATES.LOADING);
    setError(null);

    try {
      const response = await runRequest(() => uploadKopFile(file));
      await applySessionResponse(response);
    } catch {
      // Error sudah dinormalisasi oleh runRequest dan ditampilkan di modal.
    }
  }, [applySessionResponse, file, runRequest]);

  useEffect(() => {
    if (uploadStartedRef.current) return;
    uploadStartedRef.current = true;
    void beginUpload();
  }, [beginUpload]);

  const updateStructure = async (selection) => {
    const response = await runRequest(() =>
      updateKopImportStructure(sessionIdRef.current, selection),
    );
    return applySessionResponse(response);
  };

  const validateData = async () => {
    const response = await runRequest(() =>
      validateKopImportData(sessionIdRef.current),
    );
    return applySessionResponse(response);
  };

  const updateRow = async (rowId, changes) => {
    await runRequest(() =>
      updateKopImportRow(sessionIdRef.current, rowId, changes),
    );
    const response = await runRequest(() =>
      revalidateKopImport(sessionIdRef.current),
    );
    return applySessionResponse(response);
  };

  const removeRow = async (rowId) => {
    await runRequest(() => removeKopImportRow(sessionIdRef.current, rowId));
    const response = await runRequest(() =>
      revalidateKopImport(sessionIdRef.current),
    );
    return applySessionResponse(response);
  };

  const removeAllInvalidRows = async () => {
    const invalidRows = rows.filter(
      (row) => row.classification === "invalid" && !row.isRemoved,
    );

    const response = await runRequest(async () => {
      for (let index = 0; index < invalidRows.length; index += 1) {
        if (index > 0) {
          await revalidateKopImport(sessionIdRef.current);
        }
        await removeKopImportRow(sessionIdRef.current, invalidRows[index].id);
      }

      return revalidateKopImport(sessionIdRef.current);
    });

    return applySessionResponse(response);
  };

  const resolveRow = async (rowId, resolution) => {
    const response = await runRequest(() =>
      resolveKopImportRow(sessionIdRef.current, rowId, resolution),
    );
    return applySessionResponse(response);
  };

  const commit = async () =>
    runRequest(() => commitKopImport(sessionIdRef.current));

  const cancel = async () => {
    if (!sessionIdRef.current) return;

    try {
      await cancelKopImport(sessionIdRef.current);
    } catch {
      // Menutup UI tetap diizinkan jika session sudah terminal/kedaluwarsa.
    }
  };

  const unresolvedProblems = useMemo(
    () =>
      rows.filter(
        (row) => row.classification === "invalid" && !row.isRemoved,
      ),
    [rows],
  );

  const pendingClassifications = useMemo(
    () =>
      rows.filter(
        (row) =>
          [
            "duplicate",
            "revision_candidate",
            "ambiguous_candidate",
          ].includes(row.classification) && !row.resolutionAction,
      ),
    [rows],
  );

  return {
    beginUpload,
    cancel,
    commit,
    error,
    goBackToClassification: () => setState(IMPORT_FLOW_STATES.CLASSIFICATION),
    goToFinalPreview: () => setState(IMPORT_FLOW_STATES.FINAL_PREVIEW),
    goToManualSelection: () =>
      setState(IMPORT_FLOW_STATES.MANUAL_SELECTION),
    isBusy,
    pendingClassifications,
    removeAllInvalidRows,
    removeRow,
    resolveRow,
    rows,
    session,
    state,
    structureAnalysis,
    summary,
    unresolvedProblems,
    updateRow,
    updateStructure,
    validateData,
  };
}

export default useImportValidationFlow;
