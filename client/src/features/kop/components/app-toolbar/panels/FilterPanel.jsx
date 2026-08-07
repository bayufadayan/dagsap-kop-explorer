import { useState } from "react";

import PanelButton from "./PanelButton";
import PanelLayout from "./PanelLayout";
import SelectField from "./SelectField";

function FilterPanel({ filters, onApply, options }) {
  const [draft, setDraft] = useState({
    accountName: filters.accountName,
    department: filters.department,
    pic: filters.pic,
  });

  const updateDraft = (field) => {
    return (event) => {
      setDraft((current) => ({
        ...current,
        [field]: event.target.value,
      }));
    };
  };

  return (
    <PanelLayout
      title="Filter Data"
      description="Saring record berdasarkan atribut data yang tersedia."
    >
      <SelectField
        label="Departemen"
        onChange={updateDraft("department")}
        options={options.departments}
        value={draft.department}
      />
      <SelectField
        label="PIC"
        onChange={updateDraft("pic")}
        options={options.pics}
        value={draft.pic}
      />
      <SelectField
        label="Nama akun"
        onChange={updateDraft("accountName")}
        options={options.accountNames}
        value={draft.accountName}
      />
      <PanelButton onClick={() => onApply(draft)}>
        Terapkan Filter
      </PanelButton>
    </PanelLayout>
  );
}

export default FilterPanel;
