import { useEffect, useMemo, useState } from "react";

import {
  IMPORT_CLASSIFICATION_ROWS,
  IMPORT_VALIDATION_PROBLEMS,
} from "../data/importValidationDummyData";

export const IMPORT_FLOW_STATES = {
  CLASSIFICATION: "classification",
  FINAL_PREVIEW: "final-preview",
  INVALID_DATA: "invalid-data",
  LOADING: "loading",
  MANUAL_SELECTION: "manual-selection",
  PREVIEW: "preview",
  TABLE_ERROR: "table-error",
};

function useImportValidationFlow(initialScenario) {
  const [state, setState] = useState(IMPORT_FLOW_STATES.LOADING);
  const [resolvedProblemIds, setResolvedProblemIds] = useState([]);
  const [classificationDecisions, setClassificationDecisions] = useState({});

  useEffect(() => {
    const validationTimer = window.setTimeout(() => {
      setState(
        initialScenario === "format-error"
          ? IMPORT_FLOW_STATES.TABLE_ERROR
          : IMPORT_FLOW_STATES.PREVIEW,
      );
    }, 1100);

    return () => window.clearTimeout(validationTimer);
  }, [initialScenario]);

  const unresolvedProblems = useMemo(
    () =>
      IMPORT_VALIDATION_PROBLEMS.filter(
        ({ id }) => !resolvedProblemIds.includes(id),
      ),
    [resolvedProblemIds],
  );

  const pendingClassifications = IMPORT_CLASSIFICATION_ROWS.filter(
    ({ id }) => !classificationDecisions[id],
  ).length;

  const resolveProblem = (problemId) => {
    setResolvedProblemIds((currentIds) =>
      currentIds.includes(problemId)
        ? currentIds
        : [...currentIds, problemId],
    );
  };

  const resolveAllProblems = () => {
    setResolvedProblemIds(IMPORT_VALIDATION_PROBLEMS.map(({ id }) => id));
  };

  const submitDataValidation = () => {
    if (unresolvedProblems.length === 0) {
      setState(IMPORT_FLOW_STATES.CLASSIFICATION);
    }
  };

  const decideClassification = (rowId, decision) => {
    setClassificationDecisions((currentDecisions) => ({
      ...currentDecisions,
      [rowId]: decision,
    }));
  };

  return {
    classificationDecisions,
    decideClassification,
    goBackToClassification: () => setState(IMPORT_FLOW_STATES.CLASSIFICATION),
    goToClassification: () => setState(IMPORT_FLOW_STATES.CLASSIFICATION),
    goToFinalPreview: () => setState(IMPORT_FLOW_STATES.FINAL_PREVIEW),
    goToInvalidData: () => setState(IMPORT_FLOW_STATES.INVALID_DATA),
    goToManualSelection: () =>
      setState(IMPORT_FLOW_STATES.MANUAL_SELECTION),
    goToPreview: () => setState(IMPORT_FLOW_STATES.PREVIEW),
    pendingClassifications,
    resolveAllProblems,
    resolveProblem,
    state,
    submitDataValidation,
    unresolvedProblems,
  };
}

export default useImportValidationFlow;
