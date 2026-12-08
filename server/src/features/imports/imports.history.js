import { Op } from 'sequelize';

import { db, sequelize } from '../../config/database.js';
import { normalizeOrigin, originScopeWhere } from '../../shared/originScope.js';

export async function listImportHistory(actor, { page, limit, search, asal_kop, period, status }) {
  const conditions = [];
  const originScope = originScopeWhere(actor, 'import_batches');
  if (Reflect.ownKeys(originScope).length) conditions.push(originScope);
  if (actor.scopeType === 'report') conditions.push({ report_id: actor.scopeReportId });
  if (actor.accessType === 'share') {
    conditions.push({
      initiated_by_share_link_id: actor.shareLinkId,
      access_session_id: actor.accessSessionId,
    });
  }
  if (asal_kop) {
    conditions.push(
      sequelize.where(
        sequelize.cast(
          sequelize.fn(
            'LOWER',
            sequelize.fn('TRIM', sequelize.col('import_batches.asal_kop'))
          ),
          'BINARY'
        ),
        normalizeOrigin(asal_kop)
      )
    );
  }
  if (search) {
    const escapedSearch = search.replace(/[\\%_]/g, (character) => `\\${character}`);
    conditions.push({
      [Op.or]: [
        { filename: { [Op.like]: `%${escapedSearch}%` } },
        { actor_label_snapshot: { [Op.like]: `%${escapedSearch}%` } },
      ],
    });
  }
  if (period) {
    const [year, month] = period.split('-').map(Number);
    conditions.push(
      sequelize.where(
        sequelize.cast(sequelize.json('validation_summary.report_year'), 'UNSIGNED'),
        year
      ),
      sequelize.where(
        sequelize.cast(sequelize.json('validation_summary.report_month'), 'UNSIGNED'),
        month
      )
    );
  }
  if (status !== 'all') conditions.push({ status });

  const { rows, count } = await db.import_batches.findAndCountAll({
    where: conditions.length ? { [Op.and]: conditions } : {},
    order: [
      ['created_at', 'DESC'],
      ['id', 'ASC'],
    ],
    limit,
    offset: (page - 1) * limit,
    attributes: [
      'id',
      'filename',
      'asal_kop',
      'actor_label_snapshot',
      'status',
      'created_at',
      [
        sequelize.cast(sequelize.json('validation_summary.report_year'), 'UNSIGNED'),
        'report_year',
      ],
      [
        sequelize.cast(sequelize.json('validation_summary.report_month'), 'UNSIGNED'),
        'report_month',
      ],
    ],
    raw: true,
  });

  return {
    rows: rows.map((batch) => ({
      id: batch.id,
      filename: batch.filename,
      asal_kop: batch.asal_kop,
      actor: batch.actor_label_snapshot,
      status: batch.status,
      created_at: batch.created_at,
      report_year: batch.report_year ?? null,
      report_month: batch.report_month ?? null,
    })),
    pagination: {
      page,
      limit,
      total: count,
      total_pages: Math.ceil(count / limit),
    },
  };
}
