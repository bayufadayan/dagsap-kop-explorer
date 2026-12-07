import { randomUUID } from 'node:crypto';

import { Op } from 'sequelize';

import { db } from '../../config/database.js';

const SESSION_EVENTS = ['auth.login', 'auth.lock', 'auth.logout'];

export async function recordSessionEvent(
  { eventType, sessionId, userId, actorLabel },
  transaction
) {
  return db.access_audit_logs.create(
    {
      id: randomUUID(),
      event_type: eventType,
      target_user_id: userId,
      performed_by_user_id: userId,
      access_session_id: sessionId,
      actor_label_snapshot: actorLabel,
      created_at: new Date(),
    },
    { transaction }
  );
}

export async function recordLockEventOnce(session, actor, transaction) {
  if (actor.accessType !== 'user') return;
  const lastActivityAt = session.last_activity_at || session.created_at;
  const existing = await db.access_audit_logs.findOne({
    where: {
      access_session_id: session.id,
      event_type: 'auth.lock',
      created_at: { [Op.gt]: lastActivityAt },
    },
    attributes: ['id'],
    transaction,
  });
  if (existing) return;
  await recordSessionEvent(
    {
      eventType: 'auth.lock',
      sessionId: session.id,
      userId: actor.userId,
      actorLabel: actor.actorLabel,
    },
    transaction
  );
}

function getRangeStart(range) {
  if (range === 'all') return null;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(new Date())
      .map(({ type, value }) => [type, value])
  );
  const daysBack = range === 'today' ? 0 : range === '7d' ? 6 : 29;
  return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) - daysBack, -7));
}

export async function listSessionEvents({ page, limit, search, event, range }) {
  const where = {
    event_type: event === 'all' ? { [Op.in]: SESSION_EVENTS } : event,
  };
  if (search) {
    const escapedSearch = search.replace(/[\\%_]/g, (character) => `\\${character}`);
    where.actor_label_snapshot = { [Op.like]: `%${escapedSearch}%` };
  }
  const rangeStart = getRangeStart(range);
  if (rangeStart) where.created_at = { [Op.gte]: rangeStart };

  const { rows, count } = await db.access_audit_logs.findAndCountAll({
    where,
    order: [
      ['created_at', 'DESC'],
      ['id', 'ASC'],
    ],
    limit,
    offset: (page - 1) * limit,
    attributes: ['id', 'event_type', 'actor_label_snapshot', 'created_at'],
    raw: true,
  });
  return {
    rows: rows.map((row) => ({
      id: row.id,
      event_type: row.event_type,
      actor: row.actor_label_snapshot,
      created_at: row.created_at,
    })),
    pagination: {
      page,
      limit,
      total: count,
      total_pages: Math.ceil(count / limit),
    },
  };
}
