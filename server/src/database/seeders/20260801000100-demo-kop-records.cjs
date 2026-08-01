'use strict';

const { createKopFingerprints } = require('../../utils/kop-fingerprint.cjs');

const seedRows = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    tanggal: '2026-01-15',
    pic: 'Siti',
    departement: 'Finance',
    no_akun: '110001',
    nama_akun: 'Kas Operasional',
    keterangan: 'Pembelian ATK',
    reference_no: 'REF-001',
    debet: 500000,
    kredit: 0,
    saldo: 500000,
    periode: 'I',
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    tanggal: '2026-02-05',
    pic: 'Budi',
    departement: 'Operasional',
    no_akun: '210001',
    nama_akun: 'Biaya Transport',
    keterangan: 'Biaya pengiriman',
    reference_no: 'REF-002',
    debet: 100000,
    kredit: 0,
    saldo: 400000,
    periode: 'II',
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    tanggal: '2026-03-10',
    pic: 'Rina',
    departement: 'Marketing',
    no_akun: '310001',
    nama_akun: 'Biaya Promosi',
    keterangan: 'Kampanye Q1',
    reference_no: 'REF-003',
    debet: 200000,
    kredit: 0,
    saldo: 200000,
    periode: 'III',
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    tanggal: '2026-03-10',
    pic: 'Rina',
    departement: 'Marketing',
    no_akun: '310001',
    nama_akun: 'Biaya Promosi',
    keterangan: 'Kampanye Q1',
    reference_no: 'REF-003',
    debet: 250000,
    kredit: 0,
    saldo: 250000,
    periode: 'III',
  },
];

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    await queryInterface.bulkInsert(
      'kop_records',
      seedRows.map((row) => {
        const { exactKey, revisionKey } = createKopFingerprints(row);
        return {
          ...row,
          exact_key: exactKey,
          revision_key: revisionKey,
          source_filename: 'kop-seed.xlsx',
          source_import_session_id: null,
          created_at: now,
          updated_at: now,
        };
      })
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('kop_records', {
      id: seedRows.map((row) => row.id),
    });
  },
};
