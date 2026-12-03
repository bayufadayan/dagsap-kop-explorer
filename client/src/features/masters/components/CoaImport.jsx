import './CoaImport.css';

import { useState } from 'react';

import { commitCoaImport, commitDepartmentImport, commitDivisionImport, commitOriginImport, previewCoaImport, previewDepartmentImport, previewDivisionImport, previewOriginImport } from '../api/mastersApi';
import { parseCoaWorkbook } from '../helper/coaImport';
import { parseDepartmentWorkbook } from '../helper/departmentImport';
import { parseDivisionWorkbook } from '../helper/divisionImport';
import { parseOriginWorkbook } from '../helper/originImport';

export default function CoaImport({ onClose, onImported, type = 'accounts' }) {
  const department = type === 'depo-cabang';
  const division = type === 'departments';
  const origin = type === 'kop-origins';
  const label = department ? 'Departemen' : division ? 'Divisi' : origin ? 'Asal KOP' : 'COA';
  const unit = department ? 'Departemen' : division ? 'Divisi' : origin ? 'Asal KOP' : 'akun';
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState([]);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [imported, setImported] = useState(0);

  async function chooseFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setError(''); setRows([]); setPreview(null); setImported(0); setFileName(file?.name || '');
    if (!file) return;
    if (!/\.xlsx?$/i.test(file.name)) { setError('Gunakan file .xlsx atau .xls.'); return; }
    if (file.size > 8 * 1024 * 1024) { setError('Ukuran file maksimal 8 MB.'); return; }
    setWorking(true);
    try {
      const importedXlsx = await import('xlsx');
      const XLSX = importedXlsx.default || importedXlsx;
      const book = XLSX.read(await file.arrayBuffer(), { type: 'array', cellText: true });
      const parsed = department
        ? parseDepartmentWorkbook(book, XLSX)
        : division
          ? parseDivisionWorkbook(book, XLSX)
          : origin
            ? parseOriginWorkbook(book, XLSX)
            : parseCoaWorkbook(book, XLSX);
      if (new TextEncoder().encode(JSON.stringify({ rows: parsed })).length > 4 * 1024 * 1024)
        throw new Error('Isi data terlalu besar. Batas data yang dikirim adalah 4 MB.');
      const result = department
        ? await previewDepartmentImport(parsed)
        : division
          ? await previewDivisionImport(parsed)
          : origin
            ? await previewOriginImport(parsed)
            : await previewCoaImport(parsed);
      setRows(parsed); setPreview(result);
    } catch (err) {
      setError(err.response?.data?.error?.message || err.message || 'File tidak dapat dibaca.');
    } finally { setWorking(false); }
  }

  async function commit() {
    setWorking(true); setError('');
    try {
      const result = department
        ? await commitDepartmentImport(rows)
        : division
          ? await commitDivisionImport(rows)
          : origin
            ? await commitOriginImport(rows)
            : await commitCoaImport(rows);
      setImported(result.imported); setPreview(null); setRows([]);
      await onImported();
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Import gagal. Periksa kembali file.');
      setPreview(null);
    } finally { setWorking(false); }
  }

  return (
    <section className="coa-import" aria-label={`Import ${label} via Excel`}>
      <div className="coa-import-heading">
        <div><h3>Import {label} via Excel</h3><p>Tambah {unit} baru dari sheet pertama. {department ? 'Nama Departemen' : division ? 'Nama Divisi' : origin ? 'Nama Asal KOP' : 'Nomor akun'} yang sudah ada akan ditolak.</p></div>
        <button type="button" className="master-plain-icon" onClick={onClose} disabled={working} aria-label={`Tutup import ${label}`}>×</button>
      </div>
      <label className="coa-import-file">Pilih file Excel
        <input type="file" accept=".xlsx,.xls" disabled={working} onChange={chooseFile} />
      </label>
      <p className="coa-import-hint">Header: {department ? 'fina_department_code, department_name, fina_parent_department_code, parent_department_name' : division ? 'Nama Divisi atau department_name' : origin ? 'origin_location_name' : 'account_number, account_name, type, dr_cr, notes'} · Maksimal 8 MB dan 1000 baris</p>
      {working && <p role="status">Memproses {fileName}...</p>}
      {error && <div className="alert alert-danger small" role="alert">{error}</div>}
      {imported > 0 && <div className="alert alert-success small" role="status">{imported} {unit} berhasil diimport.</div>}
      {preview && (
        <>
          <p className="coa-import-summary"><strong>{rows.length} {unit} diperiksa</strong> · {preview.issues.length ? `${preview.issues.length} masalah ditemukan` : 'Siap diimport'}</p>
          {preview.issues.length > 0 ? (
            <div className="coa-import-issues" role="alert">
              <strong>File ditolak. Perbaiki masalah berikut lalu pilih kembali file.</strong>
              <ul>{preview.issues.map((issue, index) => <li key={`${issue.row_number}-${index}`}>Baris {issue.row_number}{issue.code ? ` · ${issue.code}` : ''}: {issue.message}</li>)}</ul>
            </div>
          ) : (
            <div className="coa-import-table table-responsive"><table className="table table-sm"><thead><tr><th>Baris</th>{department ? <><th>Kode FINA</th><th>Nama</th><th>Kode induk</th><th>Nama induk</th></> : division ? <th>Nama Divisi</th> : origin ? <th>Asal KOP</th> : <><th>No. akun</th><th>Nama akun</th><th>Tipe</th><th>Dr/Cr</th><th>Catatan</th></>}</tr></thead><tbody>
              {preview.rows.slice(0, 20).map((row) => <tr key={row.row_number}><td>{row.row_number}</td>{department ? <><td>{row.fina_department_code || '–'}</td><td>{row.name}</td><td>{row.fina_parent_department_code || '–'}</td><td>{row.parent_department_name || '–'}</td></> : division || origin ? <td>{row.name}</td> : <><td>{row.code}</td><td>{row.name}</td><td>{row.type || '–'}</td><td>{row.dr_cr || '–'}</td><td>{row.notes || '–'}</td></>}</tr>)}
            </tbody></table>{preview.rows.length > 20 && <p>Menampilkan 20 dari {preview.rows.length} {unit}.</p>}</div>
          )}
          <div className="coa-import-actions"><button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose} disabled={working}>Batal</button><button type="button" className="btn btn-kop btn-sm" onClick={commit} disabled={working || preview.issues.length > 0}>Import {rows.length} {unit}</button></div>
        </>
      )}
    </section>
  );
}
