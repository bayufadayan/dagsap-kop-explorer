function MetadataStrip({ fileName, rows, session }) {
  const metadata = [
    ["Nama file", fileName],
    ["Sheet", session?.selectedSheet || "—"],
    [
      "Posisi header",
      session?.headerRowNumber ? `Baris ${session.headerRowNumber}` : "—",
    ],
    ["Data ditemukan", `${session?.summary?.totalRows || rows.length} record`],
  ];

  return (
    <dl className="import-modal__metadata">
      {metadata.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default MetadataStrip;
