import { useState } from 'react';

import { executeMasterReset, previewMasterReset } from '../api/mastersApi';

export default function MasterReset({ type, label, onClose, onReset }) {
  const [preview, setPreview] = useState(null);
  const [confirmation, setConfirmation] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  async function inspect() {
    setWorking(true); setError(''); setPreview(null); setConfirmation('');
    try { setPreview(await previewMasterReset(type)); }
    catch (err) { setError(err.response?.data?.error?.message || 'Gagal memeriksa reset.'); }
    finally { setWorking(false); }
  }
  async function execute() {
    setWorking(true); setError('');
    try { await executeMasterReset(preview.preview_id); await onReset(); onClose(); }
    catch (err) { setError(err.response?.data?.error?.message || 'Reset gagal.'); setPreview(null); }
    finally { setWorking(false); }
  }
  return (
    <section className="coa-import" aria-label={`Reset ${label}`}>
      <div className="coa-import-heading"><div><h3>Reset {label}</h3><p>Hapus semua master {label} dan riwayatnya. Transaksi tidak dihapus.</p></div><button className="master-plain-icon" type="button" disabled={working} onClick={onClose} aria-label="Tutup reset">×</button></div>
      <button type="button" className="btn btn-outline-secondary btn-sm" disabled={working} onClick={inspect}>Periksa reset</button>
      {error && <p className="alert alert-danger small mt-2" role="alert">{error}</p>}
      {preview && <div className="mt-3"><p>{preview.counts.masters} master dan {preview.counts.revisions} riwayat akan dihapus.</p>
        {preview.counts.expired_drafts > 0 && <p>{preview.counts.expired_drafts} draft impor yang sudah melewati masa simpan akan dibatalkan saat reset.</p>}
        {preview.conflicts.length ? <div className="coa-import-issues" role="alert"><strong>Reset tidak dapat dijalankan:</strong><ul>{preview.conflicts.map((item) => <li key={item}>{item}</li>)}</ul></div> : <><label htmlFor="reset-master-confirm">Ketik RESET untuk mengonfirmasi</label><input id="reset-master-confirm" className="form-control form-control-sm" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /><button type="button" className="btn btn-danger btn-sm mt-2" disabled={working || confirmation !== 'RESET'} onClick={execute}>Hapus master dan riwayat</button></>}
      </div>}
    </section>
  );
}
