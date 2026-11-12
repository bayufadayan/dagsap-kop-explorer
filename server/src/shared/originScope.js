import { Op, Sequelize } from 'sequelize';

import { AppError } from './AppError.js';

export function normalizeOrigin(value) {
  return String(value || '')
    .trim()
    .toLocaleLowerCase('id-ID');
}

export function canAccessOrigin(actor, origin) {
  if (actor.originScope === null) return true;
  if (!Array.isArray(actor.originScope)) return false;
  return (
    Boolean(origin) &&
    actor.originScope.some((item) => normalizeOrigin(item) === normalizeOrigin(origin))
  );
}

export function assertOriginScope(actor, origin) {
  if (!canAccessOrigin(actor, origin))
    throw new AppError(
      'Asal KOP berada di luar cakupan akses akun',
      403,
      'ORIGIN_OUT_OF_SCOPE'
    );
}

export function originScopeWhere(actor, modelName = 'transactions') {
  if (actor.originScope === null) return {};
  const allowed = Array.isArray(actor.originScope)
    ? actor.originScope.map(normalizeOrigin)
    : [];
  return {
    [Op.and]: Sequelize.where(
      Sequelize.cast(
        Sequelize.fn('LOWER', Sequelize.fn('TRIM', Sequelize.col(`${modelName}.asal_kop`))),
        'BINARY'
      ),
      { [Op.in]: allowed }
    ),
  };
}
