import "./OriginTabs.css";

export default function OriginTabs({
  origins,
  hasUnknown,
  value,
  onChange,
  loading,
  error,
  onRetry,
}) {
  const items = [
    { value: "", label: "ALL" },
    ...origins.map((origin) => ({ value: origin, label: origin })),
    ...(hasUnknown ? [{ value: "__belum_diisi__", label: "Belum diisi" }] : []),
  ];

  return (
    <section className="origin-tabs" aria-label="Asal KOP">
      <div className="origin-tabs-heading">Asal KOP</div>
      <div className="origin-tabs-list" role="group" aria-label="Pilih Asal KOP">
        {items.map((item) => (
          <button
            key={item.value}
            type="button"
            className={value === item.value ? "origin-tabs-item is-active" : "origin-tabs-item"}
            aria-pressed={value === item.value}
            onClick={() => onChange(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {loading && (
        <p className="origin-tabs-message" role="status">
          Memuat Asal KOP...
        </p>
      )}
      {error && (
        <p className="origin-tabs-message" role="alert">
          Gagal memuat Asal KOP.{" "}
          <button type="button" onClick={onRetry}>
            Coba lagi
          </button>
        </p>
      )}
    </section>
  );
}
