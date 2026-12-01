export function parseCoaWorkbook(book, XLSX) {
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet?.['!ref']) throw new Error('File tidak memiliki data COA.');
  const range = XLSX.utils.decode_range(sheet['!ref']);
  if (range.e.r - range.s.r > 1000) throw new Error('Maksimal 1000 baris data per file.');
  const columns = {};
  const names = ['account_number', 'account_name', 'type', 'dr_cr', 'notes'];
  for (let col = range.s.c; col <= range.e.c; col += 1) {
    const cell = sheet[XLSX.utils.encode_cell({ r: range.s.r, c: col })];
    const name = String(cell?.v ?? '').trim().toLowerCase();
    if (names.includes(name)) {
      if (columns[name] !== undefined) throw new Error(`Header ${name} muncul lebih dari sekali.`);
      columns[name] = col;
    }
  }
  if (columns.account_number === undefined || columns.account_name === undefined) throw new Error('Header account_number dan account_name wajib tersedia pada baris pertama.');
  const rows = [];
  for (let row = range.s.r + 1; row <= range.e.r; row += 1) {
    const values = {};
    for (const name of names) {
      const cell = columns[name] === undefined ? null : sheet[XLSX.utils.encode_cell({ r: row, c: columns[name] })];
      if (cell?.f) throw new Error(`Rumus tidak didukung pada baris ${row + 1}; gunakan nilai biasa.`);
      if (cell?.t === 'e') throw new Error(`Nilai Excel bermasalah pada baris ${row + 1}.`);
      values[name] = cell ? String(XLSX.utils.format_cell(cell)).trim() : '';
    }
    if (Object.values(values).every((value) => value === '')) continue;
    rows.push({ row_number: row + 1, code: values.account_number, name: values.account_name, type: values.type, dr_cr: values.dr_cr, notes: values.notes });
  }
  if (!rows.length) throw new Error('File tidak memiliki baris COA.');
  return rows;
}
