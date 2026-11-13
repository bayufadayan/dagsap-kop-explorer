import { formatMoneyInput } from "../../explorer/helper/explorerFormat.js";

export async function createTemporaryWorkbook(rows, columns) {
  const imported = await import("exceljs");
  const ExcelJS = imported.default || imported;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Data sementara");
  sheet.columns = columns.map((column) => ({
    header: column.label,
    key: column.key,
    width: column.key === "description" ? 45 : 22,
  }));
  for (const row of rows) {
    sheet.addRow(
      Object.fromEntries(
        columns.map(({ key }) => [
          key,
          key === "issues"
            ? row.issues.join("; ") || "Valid"
            : ["debit", "credit", "reported_balance"].includes(key) && row[key] != null
              ? formatMoneyInput(row[key])
              : (row[key] ?? ""),
        ]),
      ),
    );
  }
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  return workbook.xlsx.writeBuffer();
}

export async function downloadTemporaryExcel(rows, columns) {
  const buffer = await createTemporaryWorkbook(rows, columns);
  const url = URL.createObjectURL(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "kop-data-sementara.xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
