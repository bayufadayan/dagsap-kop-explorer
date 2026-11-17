import { db } from '../../config/database.js';
import { AppError } from '../../shared/AppError.js';
import { assertOriginScope, normalizeOrigin } from '../../shared/originScope.js';

export async function resolveActiveOrigin(actor, value, transaction) {
  assertOriginScope(actor, value);
  const record = await db.kop_origin_masters.findOne({
    where: { normalized_name: normalizeOrigin(value) },
    transaction,
    ...(transaction ? { lock: transaction.LOCK.SHARE } : {}),
  });
  if (!record?.is_active)
    throw new AppError(
      'Pilih Asal KOP aktif yang terdaftar di Master Data.',
      422,
      'ORIGIN_MASTER_REQUIRED'
    );
  return record.name;
}
