import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { useState } from "react";

import { createMasterData, updateMasterData } from "../api/mastersApi";

export default function MasterEditorForm({ type, initial, departments, onClose, onSaved }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(initial?.name || "");
  const [aliases, setAliases] = useState((initial?.aliases || []).join(", "));
  const [code, setCode] = useState(initial?.code || "");
  const [accountType, setAccountType] = useState(initial?.type || "");
  const [drCr, setDrCr] = useState(initial?.dr_cr || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [finaCode, setFinaCode] = useState(initial?.fina_department_code || "");
  const [finaParentCode, setFinaParentCode] = useState(initial?.fina_parent_department_code || "");
  const [finaParentName, setFinaParentName] = useState(initial?.parent_department_name || "");
  const [departmentId, setDepartmentId] = useState(initial?.department_id || "");
  const [active, setActive] = useState(initial ? Boolean(initial.is_active) : true);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const editing = Boolean(initial);

  const save = useMutation({
    mutationFn: (payload) =>
      editing ? updateMasterData(type, initial.id, payload) : createMasterData(type, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["master-data"] });
      await queryClient.invalidateQueries({ queryKey: ["master-revisions"] });
      onSaved(
        editing ? "Perubahan master berhasil disimpan." : "Master baru berhasil ditambahkan.",
      );
    },
    onError: (err) =>
      setError(err.response?.data?.error?.message || "Gagal menyimpan master. Silakan coba lagi."),
  });

  function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const payload = { name: name.trim() };
    if (type === "depo-cabang") {
      payload.aliases = aliases
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      payload.fina_department_code = finaCode.trim() || null;
      payload.fina_parent_department_code = finaParentCode.trim() || null;
      payload.parent_department_name = finaParentName.trim() || null;
    }
    if (type === "accounts") {
      payload.code = code.trim();
      payload.type = accountType.trim() || null;
      payload.dr_cr = drCr.trim() || null;
      payload.notes = notes.trim() || null;
    }
    if (type === "pic-mappings") payload.department_id = departmentId;
    if (editing) {
      payload.expected_version = initial.version;
      payload.is_active = active;
      payload.reason = reason.trim();
    }
    save.mutate(payload);
  }

  const deactivateRequiresReason = editing && initial.is_active && !active;
  const canSave =
    name.trim() &&
    (type !== "accounts" || code.trim()) &&
    (type !== "pic-mappings" || departmentId) &&
    (!deactivateRequiresReason || reason.trim());

  return (
    <section className="master-editor" aria-label="Editor master data">
      <div className="master-editor-heading">
        <div>
          <h3>{editing ? "Ubah master" : "Tambah master baru"}</h3>
          <p>
            {editing
              ? `Versi ${initial.version} · Perubahan akan masuk ke riwayat.`
              : "Data ini akan menjadi referensi impor Excel."}
          </p>
        </div>
        <button
          type="button"
          className="master-plain-icon"
          aria-label="Tutup editor"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>
      <form onSubmit={handleSubmit} className="master-editor-form">
        {type === "accounts" && (
          <div>
            <label className="form-label" htmlFor="master-code">
              No. Akun
            </label>
            <input
              id="master-code"
              className="form-control form-control-sm"
              maxLength={40}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="Contoh: 6100-5001"
              required
            />
          </div>
        )}
        <div>
          <label className="form-label" htmlFor="master-name">
            {type === "accounts"
              ? "Nama Akun"
              : type === "departments"
                ? "Nama Divisi"
                : type === "depo-cabang"
                  ? "Nama Departemen"
                  : type === "kop-origins"
                    ? "Nama Asal KOP"
                    : "Nama PIC"}
          </label>
          <input
            id="master-name"
            disabled={editing && type === "kop-origins"}
            className="form-control form-control-sm"
            maxLength={type === "accounts" ? 180 : 150}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Masukkan nama"
            required
          />
          {editing && type === "kop-origins" && (
            <p className="small text-secondary mt-2">
              Nama digunakan oleh transaksi dan hak akses. Kelola status aktif/nonaktif di sini.
            </p>
          )}
        </div>
        {type === "accounts" && (
          <>
            <div>
              <label className="form-label" htmlFor="account-type">Tipe akun (opsional)</label>
              <input id="account-type" className="form-control form-control-sm" maxLength={100} value={accountType} onChange={(event) => setAccountType(event.target.value)} placeholder="Contoh: Kas/Bank" />
            </div>
            <div>
              <label className="form-label" htmlFor="account-dr-cr">Dr/Cr (opsional)</label>
              <input id="account-dr-cr" className="form-control form-control-sm" maxLength={20} value={drCr} onChange={(event) => setDrCr(event.target.value)} placeholder="Contoh: Dr" />
            </div>
            <div>
              <label className="form-label" htmlFor="account-notes">Catatan (opsional)</label>
              <textarea id="account-notes" className="form-control form-control-sm" rows={3} maxLength={65535} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </div>
          </>
        )}
        {type === "depo-cabang" && (
          <>
          <div>
            <label className="form-label" htmlFor="master-aliases">
              Nama lain (pisahkan dengan koma)
            </label>
            <input
              id="master-aliases"
              className="form-control form-control-sm"
              value={aliases}
              onChange={(event) => setAliases(event.target.value)}
              placeholder="Contoh: BDG, Bandung Kota"
            />
          </div>
          <div><label className="form-label" htmlFor="fina-code">Kode FINA (opsional)</label><input id="fina-code" className="form-control form-control-sm" maxLength={150} value={finaCode} onChange={(event) => setFinaCode(event.target.value)} /></div>
          <div><label className="form-label" htmlFor="fina-parent-code">Kode induk FINA (opsional)</label><input id="fina-parent-code" className="form-control form-control-sm" maxLength={150} value={finaParentCode} onChange={(event) => setFinaParentCode(event.target.value)} /></div>
          <div><label className="form-label" htmlFor="fina-parent-name">Nama induk (opsional)</label><input id="fina-parent-name" className="form-control form-control-sm" maxLength={150} value={finaParentName} onChange={(event) => setFinaParentName(event.target.value)} /></div>
          </>
        )}
        {type === "pic-mappings" && (
          <div>
            <label className="form-label" htmlFor="master-department">
              Divisi PIC
            </label>
            <select
              id="master-department"
              className="form-select form-select-sm"
              value={departmentId}
              onChange={(event) => setDepartmentId(event.target.value)}
              required
            >
              <option value="">Pilih divisi</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id} disabled={!department.is_active}>
                  {department.name}
                  {!department.is_active ? " (Nonaktif)" : ""}
                </option>
              ))}
            </select>
          </div>
        )}
        {editing && (
          <>
            <div>
              <label className="form-label" htmlFor="master-status">
                Status
              </label>
              <select
                id="master-status"
                className="form-select form-select-sm"
                value={active ? "active" : "inactive"}
                onChange={(event) => setActive(event.target.value === "active")}
              >
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="master-reason">
                Alasan perubahan{" "}
                {deactivateRequiresReason && <span className="text-danger">*</span>}
              </label>
              <textarea
                id="master-reason"
                className="form-control form-control-sm"
                rows={3}
                maxLength={1000}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Contoh: koreksi nama sesuai data Finance"
                required={deactivateRequiresReason}
              />
            </div>
            {deactivateRequiresReason && (
              <p className="master-info-message">
                Menonaktifkan master tidak menghapus riwayat maupun transaksi yang pernah
                menggunakannya.
              </p>
            )}
          </>
        )}
        {error && (
          <div className="alert alert-danger py-2 small mb-0" role="alert">
            {error}
          </div>
        )}
        <div className="master-form-actions">
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>
            Batal
          </button>
          <button
            type="submit"
            className="btn btn-kop btn-sm"
            disabled={!canSave || save.isPending}
          >
            <Check size={16} />
            {save.isPending ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </form>
    </section>
  );
}
