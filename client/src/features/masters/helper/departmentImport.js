export function parseDepartmentWorkbook(book, XLSX) {
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet?.['!ref']) throw new Error('File tidak memiliki data Departemen.');
  const range = XLSX.utils.decode_range(sheet['!ref']);
  if (range.e.r - range.s.r > 1000) throw new Error('Maksimal 1000 baris data per file.');
  const names = ['fina_department_code', 'department_name', 'fina_parent_department_code', 'parent_department_name'];
  const columns = {};
  for (let col = range.s.c; col <= range.e.c; col += 1) {
    const cell = sheet[XLSX.utils.encode_cell({ r: range.s.r, c: col })];
    const name = String(cell?.v ?? '').trim().toLowerCase();
    if (names.includes(name)) {
      if (columns[name] !== undefined) throw new Error(`Header ${name} muncul lebih dari sekali.`);
      columns[name] = col;
    }
  }
  if (columns.department_name === undefined) throw new Error('Header department_name wajib tersedia pada baris pertama.');
  const rows = [];
  for (let row = range.s.r + 1; row <= range.e.r; row += 1) {
    const values = {};
    for (const name of names) {
      const cell = columns[name] === undefined ? null : sheet[XLSX.utils.encode_cell({ r: row, c: columns[name] })];
      if (cell?.f || cell?.t === 'e') throw new Error(`Rumus atau nilai Excel bermasalah pada baris ${row + 1}.`);
      values[name] = cell ? String(XLSX.utils.format_cell(cell)).trim() : '';
    }
    if (Object.values(values).every((value) => !value)) continue;
    rows.push({ row_number: row + 1, name: values.department_name, fina_department_code: values.fina_department_code, fina_parent_department_code: values.fina_parent_department_code, parent_department_name: values.parent_department_name });
  }
  if (!rows.length) throw new Error('File tidak memiliki baris Departemen.');
  return rows;
}
