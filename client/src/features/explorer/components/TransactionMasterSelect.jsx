import "./TransactionMasterSelect.css";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { getMasterData } from "../../masters/api/mastersApi";
import FilterSearchSelect from "./FilterSearchSelect";

export default function TransactionMasterSelect({
  id,
  type,
  value,
  valueField = "name",
  label,
  disabled,
  canCreate,
  departmentId,
  departmentName,
  inputRef,
  invalid,
  describedBy,
  onSelect,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [newValue, setNewValue] = useState("");
  const needsDepartment = type === "pic-mappings";
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim().slice(0, 100)), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const results = useQuery({
    queryKey: ["transaction-master-options", type, query, departmentId],
    queryFn: () =>
      getMasterData(type, {
        q: query,
        limit: 20,
        ...(needsDepartment ? { department_id: departmentId } : {}),
      }),
    enabled: open && (!needsDepartment || Boolean(departmentId)),
  });
  const rows = results.data?.rows || [];
  const loading = results.isFetching || query !== search.trim().slice(0, 100);
  const text = search.trim();
  const exact = rows.some(
    (row) => String(row[valueField]).toLocaleLowerCase() === text.toLocaleLowerCase(),
  );
  const allowNew =
    canCreate &&
    text &&
    !exact &&
    !loading &&
    !results.isError &&
    (!needsDepartment || departmentName);
  const selected = rows.find((row) => String(row[valueField]) === String(value));
  const options = rows.map((row) => [
    row.id,
    type === "accounts" ? `${row.code} · ${row.name}` : row.name,
  ]);
  if (allowNew) options.push(["__new_master__", `+ Tambah “${text}”`]);

  return (
    <div
      className="transaction-master-select"
      ref={(node) => inputRef?.(node?.querySelector("button") || null)}
    >
      <FilterSearchSelect
        id={id}
        label={label}
        showLabel={false}
        value={selected?.id || (value ? "__selected_master__" : "")}
        selectedLabel={
          value ||
          (needsDepartment && !departmentName
            ? "Pilih divisi dahulu"
            : `Pilih ${label.toLocaleLowerCase("id")}`)
        }
        empty={value ? `Kosongkan ${label}` : undefined}
        options={options}
        disabled={disabled || (needsDepartment && !departmentName)}
        invalid={invalid}
        describedBy={describedBy}
        onOpenChange={setOpen}
        onSearchChange={setSearch}
        loading={loading}
        error={results.isError}
        onRetry={() => results.refetch()}
        serverSearch
        onChange={(key) => {
          const item =
            key === "__new_master__"
              ? { [valueField]: text, isNew: true }
              : rows.find((row) => String(row.id) === key) || { [valueField]: "" };
          setNewValue(item.isNew ? item[valueField] : "");
          onSelect(item);
        }}
      />
      {newValue && value === newValue && (
        <small>Master baru, dibuat saat transaksi disimpan.</small>
      )}
    </div>
  );
}
