import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, History } from "lucide-react";

import { getMasterRevisions } from "../api/mastersApi";

export default function MasterHistory({ type, record, onBack }) {
  const entityType =
    type === "kop-origins"
      ? "kop_origin"
      : type === "pic-mappings"
        ? "pic_mapping"
        : type === "accounts"
          ? "account"
          : type === "depo-cabang"
            ? "depo_cabang"
            : "department";
  const query = useQuery({
    queryKey: ["master-revisions", entityType, record.id],
    queryFn: () =>
      getMasterRevisions({ entity_type: entityType, entity_id: record.id, limit: 100 }),
  });

  return (
    <div className="master-history">
      <div className="master-history-heading">
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onBack}>
          <ArrowLeft size={16} /> Kembali
        </button>
        <h3>
          <History size={17} /> Riwayat perubahan
        </h3>
      </div>
      <p className="master-history-caption">
        {record.code ? `${record.code} · ` : ""}
        {record.name}
      </p>
      {query.isLoading && <p className="text-secondary small">Memuat riwayat...</p>}
      {query.isError && (
        <div className="alert alert-danger small">Tidak bisa memuat riwayat master.</div>
      )}
      {query.data?.length === 0 && <p className="text-secondary small">Belum ada riwayat.</p>}
      <div className="master-history-items">
        {(query.data || []).map((item) => (
          <div className="master-history-item" key={item.id}>
            <div className="d-flex justify-content-between gap-2 align-items-start">
              <strong className="text-capitalize">{item.action.replaceAll("_", " ")}</strong>
              <span className="small text-secondary">v{item.version}</span>
            </div>
            <span className="small text-secondary">
              {new Date(item.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} ·{" "}
              {item.actor_label_snapshot}
            </span>
            {item.before_data && (
              <div className="master-history-value">
                Sebelum:{" "}
                <code>
                  {item.before_data.code ? `${item.before_data.code}: ` : ""}
                  {item.before_data.name} ({item.before_data.is_active ? "Aktif" : "Nonaktif"})
                  {type === "accounts" && ` · Tipe: ${item.before_data.type || "-"} · Dr/Cr: ${item.before_data.dr_cr || "-"} · Catatan: ${item.before_data.notes || "-"}`}
                  {type === "depo-cabang" && ` · Kode FINA: ${item.before_data.fina_department_code || "-"} · Kode induk: ${item.before_data.fina_parent_department_code || "-"} · Nama induk: ${item.before_data.parent_department_name || "-"}`}
                </code>
              </div>
            )}
            <div className="master-history-value">
              Sesudah:{" "}
              <code>
                {item.after_data?.code ? `${item.after_data.code}: ` : ""}
                {item.after_data?.name} ({item.after_data?.is_active ? "Aktif" : "Nonaktif"})
                {type === "accounts" && ` · Tipe: ${item.after_data?.type || "-"} · Dr/Cr: ${item.after_data?.dr_cr || "-"} · Catatan: ${item.after_data?.notes || "-"}`}
                {type === "depo-cabang" && ` · Kode FINA: ${item.after_data?.fina_department_code || "-"} · Kode induk: ${item.after_data?.fina_parent_department_code || "-"} · Nama induk: ${item.after_data?.parent_department_name || "-"}`}
              </code>
            </div>
            {item.reason && <p className="master-history-reason">Alasan: {item.reason}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
