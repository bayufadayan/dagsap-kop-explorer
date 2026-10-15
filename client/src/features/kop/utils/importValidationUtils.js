const numberFormatter = new Intl.NumberFormat("id-ID");

export function getRowData(row) {
  return row.normalizedData || row.rawData || {};
}

export function formatValue(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (typeof value === "number") {
    return numberFormatter.format(value);
  }

  return String(value);
}

export function runUiAction(action) {
  try {
    const result = action();

    if (result?.catch) {
      void result.catch(() => {});
    }
  } catch {
    // Error sinkron akan ditampilkan oleh state error milik flow.
  }
}

export function getDefaultResolution(row) {
  if (row.classification === "duplicate") {
    return { action: "ignore" };
  }

  if (row.classification === "revision_candidate") {
    return { action: "apply_revision" };
  }

  return {
    action: "make_revision",
    targetId: row.matchedRecordIds?.[0],
  };
}
