import { randomUUID } from 'node:crypto';

import { db, sequelize } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import { assertOriginScope } from '../../shared/originScope.js';
import { buildTransactionWhere, getTransaction } from '../explorer/explorer.service.js';
import { snapshotTransaction } from '../explorer/transactionEdit.service.js';
import { transactionFingerprint } from '../imports/imports.fingerprint.js';
import { parseAmount } from '../imports/imports.parser.js';

export async function listKasbons(actor, { page, limit }) {
  const where = await buildTransactionWhere(actor, {});
  const { rows, count } = await db.transactions.findAndCountAll({
    where,
    include: [
      { model: db.kasbons, as: 'kasbon', required: true, where: { deleted_at: null } },
      { model: db.reports, as: 'report', required: true },
    ],
    order: [['transaction_date', 'DESC'], ['ledger_sequence', 'DESC']],
    limit, offset: (page - 1) * limit, distinct: true,
  });
  return { rows: rows.map((row) => ({
    id: row.kasbon.id, transaction_id: row.id, version: row.version,
    sequence: row.kasbon.sequence,
    number: `${String(row.report.year).slice(-2)}${String(row.report.month).padStart(2, '0')}${String(row.kasbon.sequence).padStart(3, '0')}`,
    pic_name: row.pic_name, department_name: row.department_name_snapshot,
    asal_kop: row.asal_kop, description: row.description, transaction_date: row.transaction_date,
    amount: String(row.kasbon.amount), realized_at: row.kasbon.realized_at,
    reference_no: row.reference_no, realized_amount: row.kasbon.realized_at ? String(row.credit) : null,
  })), total: count, page, limit };
}

export async function releaseKasbon(actor, id, input) {
  return saveRealization(actor, id, input, false);
}

export async function editKasbonAmount(actor, id, input) {
  const identity = await db.kasbons.findByPk(id, { include: [{ model: db.transactions, as: 'transaction', required: true }] });
  if (!identity || identity.deleted_at || identity.transaction.deleted_at) throw new AppError('Kasbon tidak ditemukan', 404, 'KASBON_NOT_FOUND');
  await getTransaction(actor, identity.transaction_id);
  return sequelize.transaction(async (transaction) => {
    const report = await db.reports.findByPk(identity.transaction.report_id, { transaction, lock: transaction.LOCK.UPDATE });
    const record = await db.transactions.findByPk(identity.transaction_id, { transaction, lock: transaction.LOCK.UPDATE });
    const kasbon = await db.kasbons.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!report || !record || !kasbon || record.deleted_at || kasbon.deleted_at || record.report_id !== report.id) throw new AppError('Kasbon tidak ditemukan', 404, 'KASBON_NOT_FOUND');
    assertOriginScope(actor, record.asal_kop);
    if (record.version !== input.expected_version) throw new AppError('Transaksi telah berubah.', 409, 'TRANSACTION_VERSION_CONFLICT');
    const before = snapshotTransaction(record);
    const oldAmount = String(kasbon.amount);
    const now = new Date();
    await kasbon.update({ amount: input.amount, updated_at: now }, { transaction });
    await record.update({ version: before.version + 1, updated_at: now }, { transaction });
    const after = snapshotTransaction(record);
    await db.transaction_revisions.create({ id: randomUUID(), transaction_id: record.id, version: after.version, action: 'update', source: 'web', before_data: { ...before, kasbon_amount: oldAmount }, after_data: { ...after, kasbon_amount: input.amount }, previous_fingerprint: before.current_fingerprint, new_fingerprint: after.current_fingerprint, access_session_id: actor.accessSessionId, actor_label_snapshot: actor.actorLabel, reason: input.reason, created_at: now }, { transaction });
    return { id, transaction_id: record.id, version: after.version };
  });
}

export async function editRealization(actor, id, input) {
  return saveRealization(actor, id, input, true);
}

async function saveRealization(actor, id, input, editing) {
  const identity = await db.kasbons.findByPk(id, { include: [{ model: db.transactions, as: 'transaction', required: true }] });
  if (!identity || identity.deleted_at || identity.transaction.deleted_at)
    throw new AppError('Kasbon tidak ditemukan', 404, 'KASBON_NOT_FOUND');
  await getTransaction(actor, identity.transaction_id);
  return sequelize.transaction(async (transaction) => {
    const report = await db.reports.findByPk(identity.transaction.report_id, { transaction, lock: transaction.LOCK.UPDATE });
    const record = await db.transactions.findByPk(identity.transaction_id, { transaction, lock: transaction.LOCK.UPDATE });
    const kasbon = await db.kasbons.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!report || !record || !kasbon || record.deleted_at || kasbon.deleted_at || record.report_id !== report.id)
      throw new AppError('Kasbon tidak ditemukan', 404, 'KASBON_NOT_FOUND');
    assertOriginScope(actor, record.asal_kop);
    if (record.version !== input.expected_version) throw new AppError('Transaksi telah berubah.', 409, 'TRANSACTION_VERSION_CONFLICT');
    if (Boolean(kasbon.realized_at) !== editing)
      throw new AppError(editing ? 'Kasbon belum dirilis.' : 'Kasbon sudah dirilis.', 409, 'KASBON_STATE_CONFLICT');
    if (input.realized_at < record.transaction_date) throw new AppError('Tanggal realisasi tidak boleh sebelum tanggal kasbon.', 422, 'INVALID_REALIZATION_DATE');
    const before = snapshotTransaction(record);
    const amount = parseAmount(input.amount);
    if (amount === null || amount.startsWith('-')) throw new AppError('Nominal realisasi tidak valid.', 422, 'INVALID_KASBON_AMOUNT');
    const fingerprintPayload = { ...before, account_code: before.account_code_snapshot, debit: '0.00', credit: amount, reference_no: input.reference_no };
    const currentFingerprint = transactionFingerprint(fingerprintPayload, report.year, report.month);
    const revisionFingerprint = transactionFingerprint(fingerprintPayload, report.year, report.month, true);
    const now = new Date();
    await record.update({ debit: '0.00', credit: amount, reference_no: input.reference_no, current_fingerprint: currentFingerprint, revision_fingerprint: revisionFingerprint, version: before.version + 1, updated_at: now }, { transaction });
    await kasbon.update({ realized_at: input.realized_at, updated_at: now }, { transaction });
    const after = snapshotTransaction(record);
    await db.transaction_revisions.create({ id: randomUUID(), transaction_id: record.id, version: after.version, action: 'update', source: 'web', before_data: { ...before, kasbon_realized_at: editing ? identity.realized_at : null }, after_data: { ...after, kasbon_realized_at: input.realized_at }, previous_fingerprint: before.current_fingerprint, new_fingerprint: currentFingerprint, access_session_id: actor.accessSessionId, actor_label_snapshot: actor.actorLabel, reason: input.reason, created_at: now }, { transaction });
    return { id: kasbon.id, transaction_id: record.id, version: after.version };
  });
}
