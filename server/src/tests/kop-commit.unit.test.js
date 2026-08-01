import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import db from '#database/models/index';
import { commitKopImport } from '../services/kop-import/kop-import.service.js';

const { KopImportSession, KopImportRow, KopRecord, sequelize } = db;
const normalizedData = {
  tanggal: '2026-04-01',
  pic: 'Dewi',
  departement: 'Finance',
  no_akun: '001001',
  nama_akun: 'Kas Kecil',
  keterangan: 'Pengisian kas',
  reference_no: null,
  debet: 100,
  kredit: 0,
  saldo: 100,
  periode: 'IV',
};

const session = (status = 'ready_to_commit') => ({
  id: '20000000-0000-4000-8000-000000000001',
  status,
  originalFilename: 'kop.xlsx',
  expiresAt: new Date(Date.now() + 86400000),
  summary: null,
  update: jest.fn(async function update(values) {
    Object.assign(this, values);
    return this;
  }),
});

const row = (overrides = {}) => ({
  excelRowNumber: 2,
  isRemoved: false,
  classification: 'new',
  normalizedData,
  exactKey: 'a'.repeat(64),
  revisionKey: 'b'.repeat(64),
  matchedRecordIds: [],
  resolutionAction: 'create_new',
  resolutionTargetId: null,
  ...overrides,
});

describe('transactional commit', () => {
  let transactionSpy;
  beforeEach(() => {
    jest.restoreAllMocks();
    transactionSpy = jest
      .spyOn(sequelize, 'transaction')
      .mockImplementation(async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } }));
  });

  const mockSession = (value) => {
    jest
      .spyOn(KopImportSession, 'scope')
      .mockReturnValue({ findByPk: jest.fn().mockResolvedValue(value) });
  };

  test('commit new record berhasil', async () => {
    const currentSession = session();
    mockSession(currentSession);
    jest.spyOn(KopImportRow, 'findAll').mockResolvedValue([row()]);
    const create = jest.spyOn(KopRecord, 'create').mockResolvedValue({});
    const result = await commitKopImport(currentSession.id);
    expect(create).toHaveBeenCalledTimes(1);
    expect(result.summary.insertedRows).toBe(1);
    expect(currentSession.status).toBe('committed');
  });

  test('apply revision meng-update record lama', async () => {
    const currentSession = session();
    const target = { update: jest.fn().mockResolvedValue({}) };
    mockSession(currentSession);
    jest.spyOn(KopImportRow, 'findAll').mockResolvedValue([
      row({
        classification: 'revision_candidate',
        matchedRecordIds: ['target'],
        resolutionAction: 'apply_revision',
      }),
    ]);
    jest.spyOn(KopRecord, 'findByPk').mockResolvedValue(target);
    const result = await commitKopImport(currentSession.id);
    expect(target.update).toHaveBeenCalledTimes(1);
    expect(result.summary.updatedRows).toBe(1);
  });

  test('skip tidak membuat record', async () => {
    const currentSession = session();
    mockSession(currentSession);
    jest.spyOn(KopImportRow, 'findAll').mockResolvedValue([
      row({
        classification: 'duplicate',
        matchedRecordIds: ['target'],
        resolutionAction: 'skip',
      }),
    ]);
    const create = jest.spyOn(KopRecord, 'create').mockResolvedValue({});
    const result = await commitKopImport(currentSession.id);
    expect(create).not.toHaveBeenCalled();
    expect(result.status).toBe('committed_with_skips');
  });

  test('commit kedua idempotent dan tidak menggandakan data', async () => {
    const currentSession = session('committed');
    mockSession(currentSession);
    const create = jest.spyOn(KopRecord, 'create').mockResolvedValue({});
    const result = await commitKopImport(currentSession.id);
    expect(result.idempotent).toBe(true);
    expect(create).not.toHaveBeenCalled();
  });

  test('error operasi diteruskan agar transaction melakukan rollback', async () => {
    const currentSession = session();
    mockSession(currentSession);
    jest.spyOn(KopImportRow, 'findAll').mockResolvedValue([row()]);
    jest.spyOn(KopRecord, 'create').mockRejectedValue(new Error('database failure'));
    await expect(commitKopImport(currentSession.id)).rejects.toThrow('database failure');
    expect(transactionSpy).toHaveBeenCalledTimes(1);
    expect(currentSession.update).not.toHaveBeenCalled();
  });
});
