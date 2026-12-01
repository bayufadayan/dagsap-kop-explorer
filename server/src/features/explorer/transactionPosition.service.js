import { literal,Op } from 'sequelize';

import { db } from '../../config/database.js';
import { normalizeOrigin, originScopeWhere } from '../../shared/originScope.js';

const MAX_POSITION = (1n << 64n) - 1n;

function groupWhere({ report_id, asal_kop, transaction_date }) {
  return {
    report_id,
    transaction_date,
    ...(asal_kop ? originScopeWhere({ originScope: [normalizeOrigin(asal_kop)] }) : { asal_kop: null }),
  };
}

export async function allocateAppendPosition(group, transaction) {
  const last = await db.transactions.findOne({
    where: groupWhere(group),
    attributes: ['ledger_position'],
    order: [['ledger_position', 'DESC']],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  const next = BigInt(last?.ledger_position ?? 0) + 1n;
  if (next > MAX_POSITION) throw new RangeError('Posisi transaksi penuh');
  return next.toString();
}

export async function reserveInsertionPositions(group, transaction) {
  const start = BigInt(group.start_position);
  const count = BigInt(group.count);
  if (start < 1n || count < 1n || start + count - 1n > MAX_POSITION)
    throw new RangeError('Posisi transaksi tidak valid');
  const last = await db.transactions.findOne({
    where: groupWhere(group),
    attributes: ['ledger_position'],
    order: [['ledger_position', 'DESC']],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (last && BigInt(last.ledger_position) >= start && BigInt(last.ledger_position) + count > MAX_POSITION)
    throw new RangeError('Posisi transaksi penuh');
  await db.transactions.update(
    { ledger_position: literal(`ledger_position + ${count}`) },
    { where: { ...groupWhere(group), ledger_position: { [Op.gte]: start.toString() } }, transaction }
  );
  return Array.from({ length: Number(count) }, (_, index) => (start + BigInt(index)).toString());
}
