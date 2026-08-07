import { useState } from "react";

import PanelButton from "./PanelButton";
import PanelLayout from "./PanelLayout";

function CalendarPanel({ filters, onApply, periodOptions }) {
  const [draft, setDraft] = useState({
    endDate: filters.endDate,
    period: filters.period,
    startDate: filters.startDate,
  });

  const handlePeriodChange = (event) => {
    const period = event.target.value;
    const selectedPeriod = periodOptions.find((option) => {
      return option.value === period;
    });

    setDraft((current) => ({
      ...current,
      endDate: selectedPeriod?.endDate || "",
      period,
      startDate: selectedPeriod?.startDate || "",
    }));
  };

  const handleStartDateChange = (event) => {
    setDraft((current) => ({
      ...current,
      startDate: event.target.value,
    }));
  };

  const handleEndDateChange = (event) => {
    setDraft((current) => ({
      ...current,
      endDate: event.target.value,
    }));
  };

  const hasInvalidRange = Boolean(
    draft.startDate && draft.endDate && draft.startDate > draft.endDate,
  );

  return (
    <PanelLayout
      title="Periode Data"
      description="Pilih periode laporan atau rentang tanggal khusus."
    >
      <label className="app-toolbar-panel__field">
        <span>Periode laporan</span>
        <select value={draft.period} onChange={handlePeriodChange}>
          <option value="all">Semua periode</option>
          {periodOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="app-toolbar-panel__field">
        <span>Tanggal mulai</span>
        <input
          className="app-toolbar-panel__date"
          type="date"
          value={draft.startDate}
          onChange={handleStartDateChange}
        />
      </label>
      <label className="app-toolbar-panel__field">
        <span>Tanggal selesai</span>
        <input
          className="app-toolbar-panel__date"
          type="date"
          value={draft.endDate}
          onChange={handleEndDateChange}
        />
      </label>
      {hasInvalidRange && (
        <p className="app-toolbar-panel__validation" role="alert">
          Tanggal selesai tidak boleh sebelum tanggal mulai.
        </p>
      )}
      <PanelButton disabled={hasInvalidRange} onClick={() => onApply(draft)}>
        Terapkan Periode
      </PanelButton>
    </PanelLayout>
  );
}

export default CalendarPanel;
