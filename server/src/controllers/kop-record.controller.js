import {
  paginationSchema,
  resetKopDataSchema,
} from '#validations/kop-import.validation';
import {
  getKopRecordById,
  listKopRecords,
  resetAllKopData,
} from '#services/kop-record.service';

export const list = async (req, res, next) => {
  try {
    const pagination = paginationSchema.parse(req.query);
    return res.status(200).json({
      success: true,
      message: 'Daftar record KOP berhasil diambil',
      data: await listKopRecords(pagination),
    });
  } catch (error) {
    return next(error);
  }
};

export const detail = async (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      message: 'Record KOP berhasil diambil',
      data: await getKopRecordById(req.params.id),
    });
  } catch (error) {
    return next(error);
  }
};

export const reset = async (req, res, next) => {
  try {
    resetKopDataSchema.parse(req.query);
    return res.status(200).json({
      success: true,
      message: 'Seluruh data KOP berhasil dihapus',
      data: await resetAllKopData(),
    });
  } catch (error) {
    return next(error);
  }
};
