import {
  cancelKopImport,
  commitKopImport,
  getKopImportPreview,
  getKopImportSession,
  removeKopImportRow,
  resolveKopImportRow,
  revalidateKopImport,
  updateKopImportRow,
  updateKopImportStructure,
  uploadKopFile,
  validateKopImportData,
} from '../services/kop-import/kop-import.service.js';
import {
  paginationSchema,
  resolutionSchema,
  structureSchema,
  updateRowSchema,
} from '#validations/kop-import.validation';

const sendSuccess = (res, statusCode, message, data) =>
  res.status(statusCode).json({ success: true, message, data });

export const upload = async (req, res, next) => {
  try {
    const data = await uploadKopFile(req.file);
    return sendSuccess(res, 201, 'Session import KOP berhasil dibuat', data);
  } catch (error) {
    return next(error);
  }
};

export const getSession = async (req, res, next) => {
  try {
    return sendSuccess(
      res,
      200,
      'Session import KOP berhasil diambil',
      await getKopImportSession(req.params.sessionId)
    );
  } catch (error) {
    return next(error);
  }
};

export const updateStructure = async (req, res, next) => {
  try {
    const payload = structureSchema.parse(req.body);
    return sendSuccess(
      res,
      200,
      'Analisis struktur Excel selesai',
      await updateKopImportStructure(req.params.sessionId, payload)
    );
  } catch (error) {
    return next(error);
  }
};

export const preview = async (req, res, next) => {
  try {
    const pagination = paginationSchema.parse(req.query);
    return sendSuccess(
      res,
      200,
      'Preview import KOP berhasil diambil',
      await getKopImportPreview(req.params.sessionId, pagination)
    );
  } catch (error) {
    return next(error);
  }
};

export const validateData = async (req, res, next) => {
  try {
    return sendSuccess(
      res,
      200,
      'Pemeriksaan data KOP selesai',
      await validateKopImportData(req.params.sessionId)
    );
  } catch (error) {
    return next(error);
  }
};

export const updateRow = async (req, res, next) => {
  try {
    const payload = updateRowSchema.parse(req.body);
    return sendSuccess(
      res,
      200,
      'Baris import KOP berhasil diperbarui',
      await updateKopImportRow(req.params.sessionId, req.params.rowId, payload)
    );
  } catch (error) {
    return next(error);
  }
};

export const removeRow = async (req, res, next) => {
  try {
    return sendSuccess(
      res,
      200,
      'Baris import KOP berhasil dihapus dari proses',
      await removeKopImportRow(req.params.sessionId, req.params.rowId)
    );
  } catch (error) {
    return next(error);
  }
};

export const revalidate = async (req, res, next) => {
  try {
    return sendSuccess(
      res,
      200,
      'Pemeriksaan ulang data KOP selesai',
      await revalidateKopImport(req.params.sessionId)
    );
  } catch (error) {
    return next(error);
  }
};

export const resolveRow = async (req, res, next) => {
  try {
    const payload = resolutionSchema.parse(req.body);
    return sendSuccess(
      res,
      200,
      'Resolution baris berhasil disimpan',
      await resolveKopImportRow(req.params.sessionId, req.params.rowId, payload)
    );
  } catch (error) {
    return next(error);
  }
};

export const commit = async (req, res, next) => {
  try {
    return sendSuccess(
      res,
      200,
      'Commit import KOP berhasil',
      await commitKopImport(req.params.sessionId)
    );
  } catch (error) {
    return next(error);
  }
};

export const cancel = async (req, res, next) => {
  try {
    return sendSuccess(
      res,
      200,
      'Session import KOP berhasil dibatalkan',
      await cancelKopImport(req.params.sessionId)
    );
  } catch (error) {
    return next(error);
  }
};
