const { createHash } = require('node:crypto');

const exactFields = [
  'tanggal',
  'pic',
  'departement',
  'no_akun',
  'nama_akun',
  'keterangan',
  'reference_no',
  'debet',
  'kredit',
  'saldo',
  'periode',
];

const revisionFields = exactFields.filter((field) => !['debet', 'kredit', 'saldo'].includes(field));

const canonicalValue = (field, value) => {
  if (['debet', 'kredit', 'saldo'].includes(field)) {
    const number = Number(value);
    return Number.isFinite(number) ? number.toFixed(2) : String(value ?? '');
  }

  if (value === null || value === undefined) return '';
  return String(value);
};

const fingerprintForFields = (record, fields) => {
  const canonicalObject = {};
  for (const field of fields) {
    canonicalObject[field] = canonicalValue(field, record[field]);
  }

  return createHash('sha256').update(JSON.stringify(canonicalObject)).digest('hex');
};

const createKopFingerprints = (record) => ({
  exactKey: fingerprintForFields(record, exactFields),
  revisionKey: fingerprintForFields(record, revisionFields),
});

module.exports = {
  createKopFingerprints,
  exactFields,
  revisionFields,
};
