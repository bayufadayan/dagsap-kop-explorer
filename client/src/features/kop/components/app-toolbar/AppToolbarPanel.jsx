import AddDataPanel from "./panels/AddDataPanel";
import CalendarPanel from "./panels/CalendarPanel";
import FilterPanel from "./panels/FilterPanel";
import LayerPanel from "./panels/LayerPanel";
import ViewPanel from "./panels/ViewPanel";

function AppToolbarPanel({ activeItem, controls, onImportExcel }) {
  switch (activeItem) {
    case "add":
      return <AddDataPanel onImportExcel={onImportExcel} />;
    case "calendar":
      return (
        <CalendarPanel
          filters={controls.filters}
          onApply={controls.onApplyPeriod}
          periodOptions={controls.options.periods}
        />
      );
    case "filter":
      return (
        <FilterPanel
          filters={controls.filters}
          onApply={controls.onApplyFilters}
          options={controls.options}
        />
      );
    case "layer":
      return (
        <LayerPanel
          layers={controls.layers}
          onToggle={controls.onToggleLayer}
        />
      );
    case "view":
      return (
        <ViewPanel
          onChange={controls.onViewModeChange}
          value={controls.viewMode}
        />
      );
    default:
      return null;
  }
}

export default AppToolbarPanel;
