import "./ExplorerEditTransactionForm.css";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { getMasterData } from "../../masters/api/mastersApi";
import { updateTransaction } from "../api/explorerApi";
import {
  formatMoneyInput,
  getApiErrorMessage,
  getMoneyInputCaretPosition,
  parseMoneyInput,
} from "../helper/explorerFormat";
import TransactionMasterSelect from "./TransactionMasterSelect";

export default function ExplorerEditTransactionForm({ transaction, onCancel, onSaved }) {
  const [form, setForm] = useState({
    transaction_date: transaction.transaction_date,
    period: transaction.period,
    pic_name: transaction.pic_name || "",
    department_id: transaction.department?.id || "",
    account_id: transaction.account?.id || "",
    description: transaction.description,
    reference_no: transaction.reference_no || "",
    depo_cabang: transaction.depo_cabang || "",
    asal_kop: transaction.asal_kop || "",
    debit: String(transaction.debit),
    credit: String(transaction.credit),
    reason: "",
  });
  const [accountSearch, setAccountSearch] = useState("");
  const [departmentSearch, setDepartmentSearch] = useState("");
  const [selectedAccount, setSelectedAccount] = useState(transaction.account);
  const [selectedDepartment, setSelectedDepartment] = useState(transaction.department);
  const [errorMessage, setErrorMessage] = useState("");
  const accounts = useQuery({
    queryKey: ["transaction-edit-accounts", accountSearch],
    queryFn: () => getMasterData("accounts", { q: accountSearch, limit: 100 }),
  });
  const departments = useQuery({
    queryKey: ["transaction-edit-departments", departmentSearch],
    queryFn: () => getMasterData("departments", { q: departmentSearch, limit: 100 }),
  });
  const save = useMutation({
    mutationFn: () =>
      updateTransaction(transaction.id, {
        expected_version: transaction.version,
        reason: form.reason,
        changes: {
          transaction_date: form.transaction_date,
          period: form.period,
          pic_name: form.pic_name.trim() || null,
          department_id: form.department_id,
          account_id: form.account_id,
          description: form.description,
          reference_no: form.reference_no.trim() || null,
          depo_cabang: form.depo_cabang.trim() || null,
          asal_kop: form.asal_kop.trim() || null,
          debit: form.debit,
          credit: form.credit,
        },
      }),
    onSuccess: (result) =>
      onSaved(result.changed ? "Transaksi berhasil diperbarui." : "Tidak ada perubahan data."),
    onError: (error) => setErrorMessage(getApiErrorMessage(error)),
  });

  function setField(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrorMessage("");
  }

  function updateAmount(field, event) {
    const input = event.target;
    const raw = input.value;
    const value = parseMoneyInput(raw);
    const caret = getMoneyInputCaretPosition(raw, input.selectionStart, formatMoneyInput(value));
    setField(field, value);
    window.requestAnimationFrame(() => input.setSelectionRange(caret, caret));
  }

  const visibleAccounts = accounts.data?.rows || [];
  const visibleDepartments = departments.data?.rows || [];

  return (
    <form
      className="explorer-edit-form"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <p className="explorer-edit-note">
        Perubahan tersimpan dengan versi dan riwayat audit. Saldo Excel tetap sebagai catatan
        sumber, bukan hasil perhitungan ulang.
      </p>
      <div className="explorer-edit-grid">
        <label>
          Tanggal transaksi
          <input
            type="date"
            required
            value={form.transaction_date}
            onChange={(event) => setField("transaction_date", event.target.value)}
          />
        </label>
        <label>
          Periode
          <input
            maxLength={20}
            required
            value={form.period}
            onChange={(event) => setField("period", event.target.value)}
          />
        </label>
        <label>
          Departemen
          <input
            aria-label="Cari departemen"
            placeholder="Cari departemen..."
            value={departmentSearch}
            onChange={(event) => setDepartmentSearch(event.target.value)}
          />
          <select
            required
            value={form.department_id}
            onChange={(event) => {
              setField("department_id", event.target.value);
              setSelectedDepartment(
                visibleDepartments.find((item) => item.id === event.target.value) ||
                  selectedDepartment,
              );
            }}
          >
            <option value="">Pilih departemen</option>
            {selectedDepartment &&
              !visibleDepartments.some((item) => item.id === selectedDepartment.id) && (
                <option value={selectedDepartment.id}>{selectedDepartment.name}</option>
              )}
            {visibleDepartments.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Akun
          <input
            aria-label="Cari akun"
            placeholder="Cari kode/nama akun..."
            value={accountSearch}
            onChange={(event) => setAccountSearch(event.target.value)}
          />
          <select
            required
            value={form.account_id}
            onChange={(event) => {
              setField("account_id", event.target.value);
              setSelectedAccount(
                visibleAccounts.find((item) => item.id === event.target.value) || selectedAccount,
              );
            }}
          >
            <option value="">Pilih akun</option>
            {selectedAccount && !visibleAccounts.some((item) => item.id === selectedAccount.id) && (
              <option value={selectedAccount.id}>
                {selectedAccount.code}: {selectedAccount.name}
              </option>
            )}
            {visibleAccounts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code}: {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          PIC
          <input
            maxLength={150}
            value={form.pic_name}
            onChange={(event) => setField("pic_name", event.target.value)}
            placeholder="Nama PIC yang sudah terdaftar"
          />
        </label>
        <label>
          Nomor referensi
          <input
            maxLength={120}
            value={form.reference_no}
            onChange={(event) => setField("reference_no", event.target.value)}
          />
        </label>
        <label>
          Depo/Cabang
          <input
            maxLength={150}
            value={form.depo_cabang}
            onChange={(event) => setField("depo_cabang", event.target.value)}
          />
        </label>
        <div>
          <label htmlFor="edit-transaction-origin">Asal KOP</label>
          <TransactionMasterSelect
            id="edit-transaction-origin"
            type="kop-origins"
            label="Asal KOP"
            value={form.asal_kop}
            canCreate={false}
            popupLayer={1055}
            disabled={save.isPending}
            onSelect={(item) => setField("asal_kop", item.name || "")}
          />
        </div>
        <label className="explorer-edit-full">
          Keterangan
          <textarea
            rows={3}
            maxLength={10000}
            required
            value={form.description}
            onChange={(event) => setField("description", event.target.value)}
          />
        </label>
        <label>
          Debet
          <input
            type="text"
            inputMode="decimal"
            required
            value={formatMoneyInput(form.debit)}
            onChange={(event) => updateAmount("debit", event)}
            placeholder="0"
          />
        </label>
        <label>
          Kredit
          <input
            type="text"
            inputMode="decimal"
            required
            value={formatMoneyInput(form.credit)}
            onChange={(event) => updateAmount("credit", event)}
            placeholder="0"
          />
        </label>
        <label className="explorer-edit-full">
          Alasan perubahan
          <textarea
            rows={2}
            minLength={3}
            maxLength={1000}
            required
            value={form.reason}
            onChange={(event) => setField("reason", event.target.value)}
            placeholder="Mengapa transaksi diubah?"
          />
        </label>
      </div>
      <p className="explorer-edit-hint">
        Nominal memakai titik untuk ribuan dan koma untuk desimal (contoh: 12.500,50). PIC harus
        terdaftar pada departemen terpilih.
      </p>
      {(accounts.isError || departments.isError) && (
        <div className="alert alert-warning small">
          Gagal memuat master. Coba tutup dan buka ulang formulir.
        </div>
      )}
      {errorMessage && (
        <div className="alert alert-danger small" role="alert">
          {errorMessage}
          {save.error?.response?.status === 409 &&
            " Tutup dan buka ulang detail agar menggunakan versi terbaru."}
        </div>
      )}
      <div className="explorer-edit-actions">
        <button
          type="button"
          className="btn btn-sm btn-outline-secondary"
          onClick={onCancel}
          disabled={save.isPending}
        >
          Batal
        </button>
        <button
          type="submit"
          className="btn btn-sm btn-kop"
          disabled={save.isPending || accounts.isPending || departments.isPending}
        >
          {save.isPending ? "Menyimpan..." : "Simpan Perubahan"}
        </button>
      </div>
    </form>
  );
}
