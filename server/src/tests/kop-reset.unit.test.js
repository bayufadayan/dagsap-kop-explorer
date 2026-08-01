import { describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import db from '#database/models/index';
import { resetAllKopData } from '#services/kop-record.service';

const { KopImportRow, KopImportSession, KopRecord, sequelize } = db;

describe('reset seluruh data KOP', () => {
  test('endpoint menolak request tanpa confirm=true', async () => {
    const withoutConfirmation = await request(app).delete(
      '/api/kop-records/reset'
    );
    const falseConfirmation = await request(app).delete(
      '/api/kop-records/reset?confirm=false'
    );

    expect(withoutConfirmation.status).toBe(400);
    expect(falseConfirmation.status).toBe(400);
    expect(withoutConfirmation.body.success).toBe(false);
  });

  test('service menghapus staging dan final record dalam satu transaction', async () => {
    jest.restoreAllMocks();
    const transaction = { id: 'reset-transaction' };
    const transactionSpy = jest
      .spyOn(sequelize, 'transaction')
      .mockImplementation(async (callback) => callback(transaction));
    const deleteRows = jest.spyOn(KopImportRow, 'destroy').mockResolvedValue(8);
    const deleteSessions = jest
      .spyOn(KopImportSession, 'destroy')
      .mockResolvedValue(2);
    const deleteRecords = jest.spyOn(KopRecord, 'destroy').mockResolvedValue(5);

    const result = await resetAllKopData();

    expect(transactionSpy).toHaveBeenCalledTimes(1);
    expect(deleteRows).toHaveBeenCalledWith({ where: {}, transaction });
    expect(deleteSessions).toHaveBeenCalledWith({ where: {}, transaction });
    expect(deleteRecords).toHaveBeenCalledWith({ where: {}, transaction });
    expect(result).toEqual({
      deletedRecords: 5,
      deletedImportSessions: 2,
      deletedImportRows: 8,
    });
  });
});
