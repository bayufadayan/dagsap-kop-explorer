function hasCellContent(cell) {
  return cell?.f !== undefined || cell?.F !== undefined || cell?.t === 'e'
    || (cell?.v !== undefined && cell.v !== null && String(cell.v).trim() !== '');
}

export function parseOriginWorkbook(book, XLSX) {
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet?.['!ref']) throw new Error('File tidak memiliki data Asal KOP.');

  const headerRow = XLSX.utils.decode_range(sheet['!ref']).s.r;
  const cellsByRow = new Map();
  for (const [address, cell] of Object.entries(sheet)) {
    if (address.startsWith('!') || !hasCellContent(cell)) continue;
    const { r, c } = XLSX.utils.decode_cell(address);
    if (!cellsByRow.has(r)) cellsByRow.set(r, new Map());
    cellsByRow.get(r).set(c, cell);
  }

  const headerCells = cellsByRow.get(headerRow) || new Map();
  let nameColumn;
  for (const [col, cell] of headerCells) {
    if (cell.f !== undefined || cell.F !== undefined || cell.t === 'e')
      throw new Error('Header origin_location_name tidak boleh berisi rumus atau nilai Excel bermasalah.');
    const header = String(cell.v ?? '').trim().toLocaleLowerCase('id-ID');
    if (header !== 'origin_location_name')
      throw new Error('File hanya boleh memiliki satu kolom dengan header origin_location_name.');
    if (nameColumn !== undefined)
      throw new Error('Header origin_location_name muncul lebih dari sekali.');
    nameColumn = col;
  }
  if (nameColumn === undefined)
    throw new Error('Header origin_location_name wajib tersedia pada baris pertama.');

  const dataRows = [...cellsByRow.keys()].filter((row) => row > headerRow).sort((a, b) => a - b);
  if (dataRows.length > 1000) throw new Error('Maksimal 1000 baris data per file.');

  const rows = [];
  for (const row of dataRows) {
    const cells = cellsByRow.get(row);
    for (const [col, cell] of cells) {
      if (col !== nameColumn)
        throw new Error(`Baris ${row + 1} memiliki data di luar kolom Asal KOP.`);
      if (cell.f !== undefined || cell.F !== undefined || cell.t === 'e')
        throw new Error(`Rumus atau nilai Excel bermasalah pada baris ${row + 1}.`);
    }

    const name = String(XLSX.utils.format_cell(cells.get(nameColumn))).trim();
    if (name) rows.push({ row_number: row + 1, name });
  }
  if (!rows.length) throw new Error('File tidak memiliki baris nama Asal KOP.');
  return rows;
}
