import { randomUUID } from 'node:crypto';

import { db, sequelize } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';

const fields = [
  'id',
  'name',
  'description',
  'view_config',
  'version',
  'created_at',
  'updated_at',
];

export async function listSavedViews(actor) {
  return db.saved_views.findAll({
    where: { owner_user_id: actor.userId, deleted_at: null },
    attributes: fields,
    order: [
      ['updated_at', 'DESC'],
      ['id', 'ASC'],
    ],
    limit: 200,
  });
}

export async function getSavedView(actor, id) {
  const record = await db.saved_views.findOne({
    where: { id, owner_user_id: actor.userId, deleted_at: null },
    attributes: fields,
  });
  if (!record) throw new AppError('Saved View tidak ditemukan', 404, 'VIEW_NOT_FOUND');
  return record;
}

export async function createSavedView(actor, input) {
  const now = new Date();
  return sequelize.transaction(async (transaction) => {
    // Keep the v1 Saved Views selector bounded; avoid an unbounded number of records per owner.
    const count = await db.saved_views.count({
      where: { owner_user_id: actor.userId, deleted_at: null },
      transaction,
    });
    if (count >= 200)
      throw new AppError('Maksimal 200 Saved Views aktif', 422, 'VIEW_LIMIT');
    const record = await db.saved_views.create(
      {
        id: randomUUID(),
        owner_user_id: actor.userId,
        ...input,
        version: 1,
        deleted_at: null,
        created_at: now,
        updated_at: now,
      },
      { transaction }
    );
    return record;
  });
}

export async function updateSavedView(actor, id, input) {
  return sequelize.transaction(async (transaction) => {
    const record = await db.saved_views.findOne({
      where: { id, owner_user_id: actor.userId, deleted_at: null },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!record) throw new AppError('Saved View tidak ditemukan', 404, 'VIEW_NOT_FOUND');
    if (record.version !== input.expected_version)
      throw new AppError(
        'Saved View sudah berubah. Muat ulang sebelum menyimpan.',
        409,
        'VIEW_VERSION_CONFLICT'
      );
    const changes = Object.fromEntries(
      Object.entries(input).filter(([key]) => key !== 'expected_version')
    );
    await record.update(
      { ...changes, version: record.version + 1, updated_at: new Date() },
      { transaction }
    );
    return record;
  });
}

export async function deleteSavedView(actor, id, expectedVersion) {
  return sequelize.transaction(async (transaction) => {
    const record = await db.saved_views.findOne({
      where: { id, owner_user_id: actor.userId, deleted_at: null },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!record) throw new AppError('Saved View tidak ditemukan', 404, 'VIEW_NOT_FOUND');
    if (record.version !== expectedVersion)
      throw new AppError(
        'Saved View sudah berubah. Muat ulang sebelum menghapus.',
        409,
        'VIEW_VERSION_CONFLICT'
      );
    const now = new Date();
    await record.update(
      { deleted_at: now, version: record.version + 1, updated_at: now },
      { transaction }
    );
    return { id, deleted: true };
  });
}
