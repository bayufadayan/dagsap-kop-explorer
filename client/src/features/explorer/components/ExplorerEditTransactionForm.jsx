import "./ExplorerEditTransactionForm.css";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";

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
  const [selectedAccount, setSelectedAccount] = useState(transaction.account);
  const [selectedDepartment, setSelectedDepartment] = useState(transaction.department);
  const [errorMessage, setErrorMessage] = useState("");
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

  return (
    <form
      className="explorer-edit-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!/(?:\S\s*){5}/u.test(form.reason)) {
          setErrorMessage("Alasan perubahan minimal 5 karakter selain spasi.");
          return;
        }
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
        <div>
          <label htmlFor="edit-transaction-division">Divisi</label>
          <TransactionMasterSelect
            id="edit-transaction-division"
            type="departments"
            label="Divisi"
            value={selectedDepartment?.name || ""}
            disabled={save.isPending}
            onSelect={(item) => {
              setSelectedDepartment(item);
              setField("department_id", item.id || "");
            }}
          />
        </div>
        <div>
          <label htmlFor="edit-transaction-account">Akun</label>
          <TransactionMasterSelect
            id="edit-transaction-account"
            type="accounts"
            label="Akun"
            valueField="code"
            value={selectedAccount?.code || ""}
            disabled={save.isPending}
            onSelect={(item) => {
              setSelectedAccount(item);
              setField("account_id", item.id || "");
            }}
          />
        </div>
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
            disabled={Boolean(transaction.kasbon && !transaction.kasbon.realized_at)}
            required={Boolean(transaction.kasbon?.realized_at)}
            value={form.reference_no}
            onChange={(event) => setField("reference_no", event.target.value)}
          />
        </label>
        <div>
          <label htmlFor="edit-transaction-department">Departemen</label>
          <TransactionMasterSelect
            id="edit-transaction-department"
            type="depo-cabang"
            label="Departemen"
            value={form.depo_cabang}
            canCreate={false}
            popupLayer={1055}
            disabled={save.isPending}
            onSelect={(item) => setField("depo_cabang", item.name || "")}
          />
        </div>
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
            disabled={Boolean(transaction.kasbon)}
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
            disabled={Boolean(transaction.kasbon && !transaction.kasbon.realized_at)}
            value={formatMoneyInput(form.credit)}
            onChange={(event) => updateAmount("credit", event)}
            placeholder="0"
          />
        </label>
        <label className="explorer-edit-full">
          Alasan perubahan (minimal 5 karakter selain spasi)
          <textarea
            rows={2}
            minLength={5}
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
        terdaftar pada divisi terpilih.
      </p>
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
          disabled={save.isPending || !form.account_id || !form.department_id}
        >
          {save.isPending ? "Menyimpan..." : "Simpan Perubahan"}
        </button>
      </div>
    </form>
  );
}
