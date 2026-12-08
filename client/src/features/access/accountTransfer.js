const headers = ["Nama", "Username", "Password", "Status", "Cakupan Asal KOP", "Hak Akses"];

export async function exportAccounts(accounts) {
  const imported = await import("exceljs");
  const ExcelJS = imported.default || imported;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Akun");
  sheet.columns = headers.map((header) => ({ header, width: 28 }));
  sheet.getRow(1).font = { bold: true };
  sheet.getColumn(3).numFmt = "@";
  for (const account of accounts) {
    sheet.addRow([
      account.display_name,
      account.username,
      "",
      account.is_active ? "aktif" : "nonaktif",
      JSON.stringify(account.origin_scope),
      JSON.stringify(account.permissions),
    ]);
  }
  const buffer = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "akun-kas-operasional-dee.xlsx";
  link.click();
  URL.revokeObjectURL(url);
}

export async function readAccounts(file, existingUsernames) {
  if (!file.name.toLowerCase().endsWith(".xlsx"))
    throw new Error("Pilih file Excel .xlsx hasil export akun.");
  const imported = await import("xlsx");
  const XLSX = imported.default || imported;
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = workbook.Sheets.Akun;
  if (!sheet) throw new Error("Sheet Akun tidak ditemukan.");
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false });
  if (!headers.every((header, index) => rows[0]?.[index] === header))
    throw new Error("Format kolom tidak sesuai file export akun.");
  if (rows.length > 501) throw new Error("Maksimal 500 akun dalam satu file.");
  let skipped = 0;
  const seen = new Set(existingUsernames.map((value) => value.trim().toLocaleLowerCase()));
  const accounts = rows
    .slice(1)
    .map((row, index) => {
      try {
        const [name, username, password, status, scopeText, permissionsText] = row.map(String);
        const key = username?.trim().toLocaleLowerCase();
        if (key && seen.has(key)) {
          skipped++;
          return null;
        }
        if (key) seen.add(key);
        const origin_scope = JSON.parse(scopeText);
        const permissions = JSON.parse(permissionsText);
        if (
          !name?.trim() ||
          !username?.trim() ||
          !password ||
          password.length < 8 ||
          new TextEncoder().encode(password).length > 72
        )
          throw new Error("Nama, username, atau password tidak valid.");
        if (!["aktif", "nonaktif"].includes(status?.toLowerCase()))
          throw new Error("Status harus aktif atau nonaktif.");
        if (
          origin_scope !== null &&
          (!Array.isArray(origin_scope) ||
            !origin_scope.length ||
            origin_scope.some((value) => typeof value !== "string"))
        )
          throw new Error("Cakupan Asal KOP tidak valid.");
        if (!Array.isArray(permissions) || permissions.some((value) => typeof value !== "string"))
          throw new Error("Hak akses tidak valid.");
        return {
          display_name: name.trim(),
          username: username.trim(),
          password,
          is_active: status.toLowerCase() === "aktif",
          origin_scope,
          permissions,
        };
      } catch (error) {
        throw new Error(`Baris ${index + 2}: ${error.message}`, { cause: error });
      }
    })
    .filter(Boolean);
  return { accounts, skipped };
}
