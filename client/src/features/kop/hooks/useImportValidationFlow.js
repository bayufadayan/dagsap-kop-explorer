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

  const resetFlow = useCallback(() => {
    uploadStartedRef.current = false;
    sessionIdRef.current = null;
    setState(IMPORT_FLOW_STATES.LOADING);
    setSession(null);
    setRows([]);
    setSummary(null);
    setStructureAnalysis(null);
    setError(null);
    setIsBusy(false);
  }, []);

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

  const runSessionRequest = useCallback(
    (request) =>
      runRequest(async () => {
        const response = await request();
        await applySessionResponse(response);
        return response;
      }),
    [applySessionResponse, runRequest],
  );

  const beginUpload = useCallback(async () => {
    setState(IMPORT_FLOW_STATES.LOADING);
    setError(null);

    try {
      await runSessionRequest(() => uploadKopFile(file));
    } catch {
      // Error sudah dinormalisasi oleh runRequest dan ditampilkan di modal.
    }
  }, [file, runSessionRequest]);

  useEffect(() => {
    if (uploadStartedRef.current) return;
    uploadStartedRef.current = true;
    void beginUpload();
  }, [beginUpload]);

  const updateStructure = async (selection) => {
    return runSessionRequest(() =>
      updateKopImportStructure(sessionIdRef.current, selection),
    );
  };

  const validateData = async () => {
    return runSessionRequest(() =>
      validateKopImportData(sessionIdRef.current),
    );
  };

  const updateRow = async (rowId, changes) => {
    return runSessionRequest(async () => {
      await updateKopImportRow(sessionIdRef.current, rowId, changes);
      return revalidateKopImport(sessionIdRef.current);
    });
  };

  const removeRow = async (rowId) => {
    return runSessionRequest(async () => {
      await removeKopImportRow(sessionIdRef.current, rowId);
      return revalidateKopImport(sessionIdRef.current);
    });
  };

  const removeAllInvalidRows = async () => {
    const invalidRows = rows.filter(
      (row) => row.classification === "invalid" && !row.isRemoved,
    );

    return runSessionRequest(async () => {
      for (let index = 0; index < invalidRows.length; index += 1) {
        if (index > 0) {
          await revalidateKopImport(sessionIdRef.current);
        }
        await removeKopImportRow(sessionIdRef.current, invalidRows[index].id);
      }

      return revalidateKopImport(sessionIdRef.current);
    });
  };

  const resolveRow = async (rowId, resolution) => {
    return runSessionRequest(() =>
      resolveKopImportRow(sessionIdRef.current, rowId, resolution),
    );
  };

  const commit = async () =>
    runRequest(() => commitKopImport(sessionIdRef.current));

  const cancel = async () => {
    const sessionId = sessionIdRef.current;
    sessionIdRef.current = null;
    setIsBusy(true);

    try {
      if (sessionId) {
        await cancelKopImport(sessionId);
      }
    } catch {
      // Menutup UI tetap diizinkan jika session sudah terminal/kedaluwarsa.
    } finally {
      resetFlow();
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
