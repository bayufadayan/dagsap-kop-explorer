function SelectField({ label, onChange, options, value }) {
  return (
    <label className="app-toolbar-panel__field">
      <span>{label}</span>
      <select value={value} onChange={onChange}>
        <option value="all">Semua</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

export default SelectField;
