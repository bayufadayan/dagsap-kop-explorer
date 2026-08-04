import { useMemo, useState } from "react";

const INITIAL_FILTERS = {
  accountName: "all",
  department: "all",
  endDate: "",
  period: "all",
  pic: "all",
  startDate: "",
};

const INITIAL_LAYERS = {
  account: true,
  identity: true,
  reference: true,
  transaction: true,
};

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const formatDate = (value) =>
  value ? dateFormatter.format(new Date(`${value}T00:00:00`)) : null;

const uniqueValues = (data, field) =>
  [...new Set(data.map((record) => record[field]).filter(Boolean))].sort(
    (left, right) => left.localeCompare(right, "id"),
  );

function useKopExplorerControls(data) {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [layers, setLayers] = useState(INITIAL_LAYERS);
  const [viewMode, setViewMode] = useState("table");

  const options = useMemo(
    () => ({
      accountNames: uniqueValues(data, "accountName"),
      departments: uniqueValues(data, "department"),
      periods: uniqueValues(data, "period").map((period) => {
        const periodDates = data
          .filter((record) => record.period === period)
          .map((record) => record.date)
          .sort();

        return {
          endDate: periodDates.at(-1) || "",
          label: `Periode ${period}`,
          startDate: periodDates[0] || "",
          value: period,
        };
      }),
      pics: uniqueValues(data, "pic"),
    }),
    [data],
  );

  const filteredData = useMemo(
    () =>
      data.filter((record) => {
        if (filters.startDate && record.date < filters.startDate) return false;
        if (filters.endDate && record.date > filters.endDate) return false;
        if (filters.period !== "all" && record.period !== filters.period) return false;
        if (
          filters.department !== "all" &&
          record.department !== filters.department
        ) return false;
        if (filters.pic !== "all" && record.pic !== filters.pic) return false;
        if (
          filters.accountName !== "all" &&
          record.accountName !== filters.accountName
        ) return false;
        return true;
      }),
    [data, filters],
  );

  const periodRange = useMemo(() => {
    const startLabel = formatDate(filters.startDate);
    const endLabel = formatDate(filters.endDate);
    if (startLabel && endLabel) return `${startLabel} – ${endLabel}`;
    if (startLabel) return `Sejak ${startLabel}`;
    if (endLabel) return `Sampai ${endLabel}`;
    return null;
  }, [filters.endDate, filters.startDate]);

  const activeFilters = useMemo(() => {
    const result = [];
    if (filters.period !== "all") {
      result.push({ id: "period", label: `Periode ${filters.period}` });
    }
    if (periodRange) result.push({ id: "dateRange", label: periodRange });
    if (filters.department !== "all") {
      result.push({ id: "department", label: filters.department });
    }
    if (filters.pic !== "all") result.push({ id: "pic", label: filters.pic });
    if (filters.accountName !== "all") {
      result.push({ id: "accountName", label: filters.accountName });
    }
    return result;
  }, [filters, periodRange]);

  const applyPeriod = ({ endDate, period, startDate }) => {
    setFilters((current) => ({
      ...current,
      endDate,
      period,
      startDate,
    }));
  };

  const applyFilters = (nextFilters) => {
    setFilters((current) => ({ ...current, ...nextFilters }));
  };

  const clearFilter = (filterId) => {
    setFilters((current) => {
      if (filterId === "dateRange") {
        return { ...current, endDate: "", startDate: "" };
      }
      return { ...current, [filterId]: "all" };
    });
  };

  const toggleLayer = (layerId) => {
    setLayers((current) => ({ ...current, [layerId]: !current[layerId] }));
  };

  return {
    activeFilters,
    applyFilters,
    applyPeriod,
    clearAllFilters: () => setFilters(INITIAL_FILTERS),
    clearFilter,
    filteredData,
    filters,
    layers,
    options,
    periodRange,
    setViewMode,
    toggleLayer,
    viewMode,
  };
}

export default useKopExplorerControls;
