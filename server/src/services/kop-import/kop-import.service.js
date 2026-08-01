import XLSX from 'xlsx';
import { Op } from 'sequelize';
import db from '#database/models/index';
import { AppError } from '#errors/app.error';
import {
  EMPTY_SUMMARY,
  NEXT_ACTION_BY_STATUS,
  RESOLUTIONS_BY_CLASSIFICATION,
  SESSION_TTL_DAYS,
  STATUS_TRANSITIONS,
} from '#constants/kop-import.constants';
import { validateExcelFile } from './kop-file-validation.service.js';
import { analyzeWorkbookStructure } from './kop-structure-validation.service.js';
import { validateAndNormalizeRecord } from './kop-record-validation.service.js';
import { classifyNormalizedRecords, loadComparisonRecords } from './kop-classification.service.js';

const { KopImportSession, KopImportRow, KopRecord, sequelize } = db;
const TERMINAL_STATUSES = new Set([
  'committed',
  'committed_with_skips',
  'cancelled',
  'failed',
  'expired',
]);

const publicSession = (session) => {
  const value = session?.toJSON ? session.toJSON() : { ...session };
  delete value.sourceFile;
  delete value.source_file;
  return value;
};

const responseData = (session, extra = {}) => ({
  sessionId: session.id,
  status: session.status,
  nextAction: NEXT_ACTION_BY_STATUS[session.status] ?? null,
  summary: session.summary || { ...EMPTY_SUMMARY },
  ...extra,
});

const getSessionOrFail = async (sessionId, options = {}) => {
  const model = options.withSourceFile
    ? KopImportSession.scope('withSourceFile')
    : KopImportSession;
  const session = await model.findByPk(sessionId, options.query || {});
  if (!session) throw new AppError('Session import KOP tidak ditemukan.', 404);
  if (
    new Date(session.expiresAt).getTime() <= Date.now() &&
    !['committed', 'committed_with_skips', 'cancelled', 'failed', 'expired'].includes(
      session.status
    )
  ) {
    ensureTransition(session, 'expired');
    await session.update({ status: 'expired' }, options.query || {});
    throw new AppError('Session import KOP sudah kedaluwarsa.', 410);
  }
  if (session.status === 'expired')
    throw new AppError('Session import KOP sudah kedaluwarsa.', 410);
  return session;
};

const ensureStatus = (session, allowedStatuses) => {
  if (!allowedStatuses.includes(session.status)) {
    throw new AppError('Tahap proses tidak sesuai dengan status session saat ini.', 409, {
      currentStatus: session.status,
      allowedStatuses,
      nextAction: NEXT_ACTION_BY_STATUS[session.status] ?? null,
    });
  }
};

const ensureTransition = (session, nextStatus) => {
  const allowedTransitions = STATUS_TRANSITIONS[session.status] || [];
  if (!allowedTransitions.includes(nextStatus)) {
    throw new AppError('Transisi status session tidak valid.', 409, {
      currentStatus: session.status,
      requestedStatus: nextStatus,
      allowedTransitions,
    });
  }
};

const summarizeRows = (rows, commitCounts = {}) => {
  const activeRows = rows.filter((row) => !row.isRemoved);
  return {
    ...EMPTY_SUMMARY,
    totalRows: activeRows.length,
    validRows: activeRows.filter((row) => row.classification && row.classification !== 'invalid')
      .length,
    invalidRows: activeRows.filter((row) => row.classification === 'invalid').length,
    newRows: activeRows.filter((row) => row.classification === 'new').length,
    duplicateRows: activeRows.filter((row) => row.classification === 'duplicate').length,
    revisionCandidateRows: activeRows.filter((row) => row.classification === 'revision_candidate')
      .length,
    ambiguousCandidateRows: activeRows.filter((row) => row.classification === 'ambiguous_candidate')
      .length,
    ignoredRows: activeRows.filter((row) => row.resolutionAction === 'ignore').length,
    skippedRows: activeRows.filter((row) => row.resolutionAction === 'skip').length,
    insertedRows: commitCounts.insertedRows || 0,
    updatedRows: commitCounts.updatedRows || 0,
  };
};

const persistStructureResult = async (session, result) => {
  ensureTransition(session, result.status);
  await sequelize.transaction(async (transaction) => {
    if (result.status === 'structure_validated') {
      await KopImportRow.destroy({ where: { sessionId: session.id }, transaction });
      await KopImportRow.bulkCreate(
        result.stagingRows.map((row) => ({ ...row, sessionId: session.id })),
        { transaction }
      );
    }
    await session.update(
      {
        selectedSheet: result.selectedSheet ?? session.selectedSheet,
        headerRowNumber: result.headerRowNumber ?? null,
        endRowNumber: result.endRowNumber ?? null,
        columnMapping: result.columnMapping ?? null,
        structureAnalysis: result.analysis,
        status: result.status,
        summary:
          result.status === 'structure_validated'
            ? { ...EMPTY_SUMMARY, totalRows: result.stagingRows.length }
            : session.summary,
      },
      { transaction }
    );
  });
};

export const uploadKopFile = async (file) => {
  const { workbook, extension } = validateExcelFile(file);
  const structure = analyzeWorkbookStructure(workbook);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + SESSION_TTL_DAYS);
  const session = await KopImportSession.scope('withSourceFile').create({
    originalFilename: file.originalname,
    fileExtension: extension,
    mimeType: file.mimetype,
    fileSize: file.size,
    sourceFile: file.buffer,
    status: structure.status,
    expiresAt,
    summary: { ...EMPTY_SUMMARY },
  });
  await persistStructureResult(session, structure);
  return responseData(session, {
    warnings: structure.warnings,
    structureAnalysis: structure.analysis,
    selectedSheet: session.selectedSheet,
    headerRowNumber: session.headerRowNumber,
    endRowNumber: session.endRowNumber,
    columnMapping: session.columnMapping,
  });
};

export const getKopImportSession = async (sessionId) => {
  const session = await getSessionOrFail(sessionId);
  return responseData(session, { session: publicSession(session) });
};

export const updateKopImportStructure = async (sessionId, selection) => {
  const session = await getSessionOrFail(sessionId, { withSourceFile: true });
  ensureStatus(session, [
    'needs_sheet_selection',
    'needs_header_selection',
    'needs_column_mapping',
    'needs_table_boundary',
    'structure_validated',
  ]);
  let workbook;
  try {
    workbook = XLSX.read(session.sourceFile, { type: 'buffer', cellDates: true });
  } catch {
    throw new AppError('File Excel staging tidak dapat dibaca kembali.', 409);
  }
  const sheetChanged = selection.sheetName && selection.sheetName !== session.selectedSheet;
  const headerChanged =
    selection.headerRowNumber !== undefined &&
    selection.headerRowNumber !== session.headerRowNumber;
  const mergedSelection = {
    sheetName: selection.sheetName ?? session.selectedSheet ?? undefined,
    headerRowNumber:
      sheetChanged && selection.headerRowNumber === undefined
        ? undefined
        : (selection.headerRowNumber ?? session.headerRowNumber ?? undefined),
    columnMapping:
      selection.columnMapping ??
      (!sheetChanged && !headerChanged ? (session.columnMapping ?? undefined) : undefined),
    endRowNumber: selection.endRowNumber ?? undefined,
  };
  const result = analyzeWorkbookStructure(workbook, mergedSelection);
  await persistStructureResult(session, result);
  return responseData(session, {
    warnings: result.warnings,
    structureAnalysis: result.analysis,
    selectedSheet: session.selectedSheet,
    headerRowNumber: session.headerRowNumber,
    endRowNumber: session.endRowNumber,
    columnMapping: session.columnMapping,
  });
};

export const getKopImportPreview = async (sessionId, { page, limit }) => {
  const session = await getSessionOrFail(sessionId);
  const { count, rows } = await KopImportRow.findAndCountAll({
    where: { sessionId },
    order: [['excelRowNumber', 'ASC']],
    offset: (page - 1) * limit,
    limit,
  });
  return responseData(session, {
    pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) },
    rows,
  });
};

const validateAndClassify = async (session, allowedStatuses) => {
  ensureStatus(session, allowedStatuses);
  const rows = await KopImportRow.findAll({
    where: { sessionId: session.id, isRemoved: false },
    order: [['excelRowNumber', 'ASC']],
  });
  if (!rows.length) throw new AppError('Data tidak ditemukan', 400);

  const validated = rows.map((row) => validateAndNormalizeRecord(row.rawData));
  const hasInvalid = validated.some((result) => result.errors.length > 0);
  if (hasInvalid) {
    ensureTransition(session, 'needs_row_correction');
    await sequelize.transaction(async (transaction) => {
      for (let index = 0; index < rows.length; index += 1) {
        const result = validated[index];
        await rows[index].update(
          {
            normalizedData: result.normalizedData,
            validationErrors: result.errors,
            classification: result.errors.length ? 'invalid' : null,
            exactKey: null,
            revisionKey: null,
            matchedRecordIds: null,
            resolutionAction: null,
            resolutionTargetId: null,
          },
          { transaction }
        );
      }
      const summary = summarizeRows(rows);
      summary.invalidRows = validated.filter((result) => result.errors.length).length;
      summary.validRows = rows.length - summary.invalidRows;
      await session.update({ status: 'needs_row_correction', summary }, { transaction });
    });
    return responseData(session, {
      rowsWithErrors: rows.filter((row) => row.classification === 'invalid'),
    });
  }

  const normalizedRecords = validated.map((result) => result.normalizedData);
  const comparisonRecords = await loadComparisonRecords(normalizedRecords);
  const classifications = classifyNormalizedRecords(normalizedRecords, comparisonRecords);
  const needsResolution = classifications.some(
    (classification) => classification.classification !== 'new' && !classification.resolutionAction
  );
  const nextStatus = needsResolution ? 'needs_resolution' : 'ready_to_commit';
  ensureTransition(session, nextStatus);
  await sequelize.transaction(async (transaction) => {
    for (let index = 0; index < rows.length; index += 1) {
      await rows[index].update(
        {
          normalizedData: normalizedRecords[index],
          validationErrors: [],
          ...classifications[index],
          resolutionTargetId: null,
        },
        { transaction }
      );
    }
    await session.update({ status: nextStatus, summary: summarizeRows(rows) }, { transaction });
  });
  return responseData(session);
};

export const validateKopImportData = async (sessionId) => {
  const session = await getSessionOrFail(sessionId);
  return validateAndClassify(session, ['structure_validated']);
};

export const updateKopImportRow = async (sessionId, rowId, changes) => {
  const session = await getSessionOrFail(sessionId);
  ensureStatus(session, ['needs_row_correction']);
  const row = await KopImportRow.findOne({ where: { id: rowId, sessionId } });
  if (!row) throw new AppError('Baris import KOP tidak ditemukan.', 404);
  if (row.isRemoved) throw new AppError('Baris sudah dihapus dari proses import.', 409);
  await row.update({
    rawData: { ...row.rawData, ...changes },
    normalizedData: null,
    validationErrors: null,
    classification: null,
    exactKey: null,
    revisionKey: null,
    matchedRecordIds: null,
    resolutionAction: null,
    resolutionTargetId: null,
  });
  return responseData(session, { row });
};

export const removeKopImportRow = async (sessionId, rowId) => {
  const session = await getSessionOrFail(sessionId);
  ensureStatus(session, ['needs_row_correction', 'needs_resolution', 'ready_to_commit']);
  const row = await KopImportRow.findOne({ where: { id: rowId, sessionId } });
  if (!row) throw new AppError('Baris import KOP tidak ditemukan.', 404);
  await row.update({ isRemoved: true });
  ensureTransition(session, 'structure_validated');
  await session.update({ status: 'structure_validated' });
  return responseData(session, { rowId, removed: true });
};

export const revalidateKopImport = async (sessionId) => {
  const session = await getSessionOrFail(sessionId);
  return validateAndClassify(session, [
    'needs_row_correction',
    'needs_resolution',
    'ready_to_commit',
    'structure_validated',
  ]);
};

export const resolveKopImportRow = async (sessionId, rowId, { action, targetId }) => {
  const session = await getSessionOrFail(sessionId);
  ensureStatus(session, ['needs_resolution']);
  const row = await KopImportRow.findOne({ where: { id: rowId, sessionId, isRemoved: false } });
  if (!row) throw new AppError('Baris import KOP tidak ditemukan.', 404);
  const allowedActions = RESOLUTIONS_BY_CLASSIFICATION[row.classification] || [];
  if (!allowedActions.includes(action)) {
    throw new AppError('Resolution action tidak sesuai dengan klasifikasi baris.', 400, {
      classification: row.classification,
      allowedActions,
    });
  }
  const matchedIds = row.matchedRecordIds || [];
  const targetRequired =
    action === 'make_revision' || (action === 'replace' && matchedIds.length > 1);
  if (targetRequired && !targetId) {
    throw new AppError('resolution_target_id wajib dipilih untuk action ini.', 400);
  }
  if (targetId && !matchedIds.includes(targetId)) {
    throw new AppError('Target record tidak termasuk kandidat yang cocok.', 400);
  }
  await row.update({ resolutionAction: action, resolutionTargetId: targetId || null });
  const unresolved = await KopImportRow.count({
    where: {
      sessionId,
      isRemoved: false,
      classification: { [Op.in]: ['duplicate', 'revision_candidate', 'ambiguous_candidate'] },
      resolutionAction: null,
    },
  });
  const rows = await KopImportRow.findAll({ where: { sessionId } });
  const nextStatus = unresolved === 0 ? 'ready_to_commit' : 'needs_resolution';
  ensureTransition(session, nextStatus);
  await session.update({ status: nextStatus, summary: summarizeRows(rows) });
  return responseData(session, { row });
};

const recordValues = (row, session) => ({
  tanggal: row.normalizedData.tanggal,
  pic: row.normalizedData.pic,
  departement: row.normalizedData.departement,
  noAkun: row.normalizedData.no_akun,
  namaAkun: row.normalizedData.nama_akun,
  keterangan: row.normalizedData.keterangan,
  referenceNo: row.normalizedData.reference_no,
  debet: row.normalizedData.debet,
  kredit: row.normalizedData.kredit,
  saldo: row.normalizedData.saldo,
  periode: row.normalizedData.periode,
  exactKey: row.exactKey,
  revisionKey: row.revisionKey,
  sourceFilename: session.originalFilename,
  sourceImportSessionId: session.id,
});

export const commitKopImport = async (sessionId) =>
  sequelize.transaction(async (transaction) => {
    const session = await getSessionOrFail(sessionId, {
      withSourceFile: true,
      query: { transaction, lock: transaction.LOCK.UPDATE },
    });
    if (['committed', 'committed_with_skips'].includes(session.status)) {
      return responseData(session, { idempotent: true });
    }
    ensureStatus(session, ['ready_to_commit']);
    if (TERMINAL_STATUSES.has(session.status)) {
      throw new AppError('Session tidak dapat di-commit.', 409);
    }
    const rows = await KopImportRow.findAll({
      where: { sessionId, isRemoved: false },
      order: [['excelRowNumber', 'ASC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (rows.some((row) => row.classification === 'invalid' || !row.normalizedData)) {
      throw new AppError('Masih terdapat baris invalid yang aktif.', 409);
    }
    if (
      rows.some(
        (row) =>
          ['duplicate', 'revision_candidate', 'ambiguous_candidate'].includes(row.classification) &&
          !row.resolutionAction
      )
    ) {
      throw new AppError('Masih terdapat baris yang belum memiliki resolution.', 409);
    }

    let insertedRows = 0;
    let updatedRows = 0;
    let skippedRows = 0;
    for (const row of rows) {
      const action = row.resolutionAction;
      if (action === 'ignore') continue;
      if (action === 'skip') {
        skippedRows += 1;
        continue;
      }
      if (action === 'create_new') {
        await KopRecord.create(recordValues(row, session), { transaction });
        insertedRows += 1;
        continue;
      }

      const matchedIds = row.matchedRecordIds || [];
      const targetId = row.resolutionTargetId || (matchedIds.length === 1 ? matchedIds[0] : null);
      if (!targetId || !matchedIds.includes(targetId)) {
        throw new AppError(`Target resolution baris Excel ${row.excelRowNumber} tidak valid.`, 409);
      }
      const target = await KopRecord.findByPk(targetId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!target) throw new AppError('Record target resolution tidak ditemukan.', 409);
      await target.update(recordValues(row, session), { transaction });
      updatedRows += 1;
    }

    const summary = summarizeRows(rows, { insertedRows, updatedRows });
    summary.skippedRows = skippedRows;
    const status = skippedRows > 0 ? 'committed_with_skips' : 'committed';
    ensureTransition(session, status);
    await session.update(
      { status, summary, committedAt: new Date(), sourceFile: Buffer.alloc(0) },
      { transaction }
    );
    return responseData(session, { idempotent: false });
  });

export const cancelKopImport = async (sessionId) => {
  const session = await getSessionOrFail(sessionId, { withSourceFile: true });
  if (['committed', 'committed_with_skips'].includes(session.status)) {
    throw new AppError('Session yang sudah di-commit tidak dapat dibatalkan.', 409);
  }
  if (session.status !== 'cancelled') {
    ensureTransition(session, 'cancelled');
    await session.update({ status: 'cancelled', sourceFile: Buffer.alloc(0) });
  }
  return responseData(session);
};
