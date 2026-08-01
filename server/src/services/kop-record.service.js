import db from '#database/models/index';
import { AppError } from '#errors/app.error';

const { KopImportRow, KopImportSession, KopRecord, sequelize } = db;

export const listKopRecords = async ({ page, limit }) => {
  const { count, rows } = await KopRecord.findAndCountAll({
    order: [
      ['tanggal', 'DESC'],
      ['createdAt', 'DESC'],
    ],
    offset: (page - 1) * limit,
    limit,
  });
  return {
    pagination: {
      page,
      limit,
      total: count,
      totalPages: Math.ceil(count / limit),
    },
    records: rows,
  };
};

export const getKopRecordById = async (id) => {
  const record = await KopRecord.findByPk(id);
  if (!record) throw new AppError('Record KOP tidak ditemukan.', 404);
  return record;
};

export const resetAllKopData = async () =>
  sequelize.transaction(async (transaction) => {
    const deletedImportRows = await KopImportRow.destroy({
      where: {},
      transaction,
    });
    const deletedImportSessions = await KopImportSession.destroy({
      where: {},
      transaction,
    });
    const deletedRecords = await KopRecord.destroy({ where: {}, transaction });

    return {
      deletedRecords,
      deletedImportSessions,
      deletedImportRows,
    };
  });
