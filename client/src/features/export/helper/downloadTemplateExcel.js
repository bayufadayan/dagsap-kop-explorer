import { IMPORT_FIELDS } from "../../imports/helper/excelInspector.js";

export async function downloadTemplateExcel() {
  const imported = await import("exceljs");
  const ExcelJS = imported.default || imported;
  const workbook = new ExcelJS.Workbook();
  const info = workbook.addWorksheet("Info");
  info.columns = [{ width: 28 }, { width: 95 }];
  info.addRows([
    ["Template KOP", "Isi transaksi pada sheet KOP mulai baris kedua."],
    ["Kolom wajib", "Tanggal, Keterangan, Debet, Kredit, dan Periode wajib dipetakan."],
    ["Tanggal", "Isi tanggal transaksi sebagai tanggal Excel."],
    [
      "Nominal",
      "Isi debet, kredit, dan saldo sebagai angka; jangan mengisi debet dan kredit sekaligus.",
    ],
    [
      "Departemen",
      "Isi lokasi tiap baris bila tersedia; nilai kosong dapat dilengkapi saat import.",
    ],
    ["Asal KOP", "Pilih asal KOP saat proses import."],
  ]);
  info.getColumn(1).font = { bold: true };
  info.getColumn(2).alignment = { wrapText: true, vertical: "top" };
  const kop = workbook.addWorksheet("KOP");
  const columnOrder = [
    "transaction_date", "depo_cabang", "pic_name", "department_name", "account_code",
    "account_name", "description", "reference_no", "debit", "credit", "reported_balance", "period",
  ];
  kop.columns = columnOrder.map((key) => IMPORT_FIELDS.find((field) => field.key === key)).map((field) => ({
    header: field.label,
    key: field.key,
    width: field.key === "description" ? 42 : 20,
  }));
  kop.getRow(1).font = { bold: true };
  kop.views = [{ state: "frozen", ySplit: 1 }];
  const buffer = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "template-kop.xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
