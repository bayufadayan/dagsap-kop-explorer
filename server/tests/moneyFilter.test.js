import assert from 'node:assert/strict';
import test from 'node:test';

import { db, sequelize } from '../src/config/database.js';
import { buildTransactionWhere } from '../src/features/explorer/explorer.service.js';

test('money filters normalize negative and grouped amounts before matching DECIMAL values', async () => {
  const actor = { originScope: null, scopeType: 'all' };
  async function query(value, operator = 'equals') {
    const where = await buildTransactionWhere(actor, {
      column_filters: { reported_balance: { value, operator } },
    });
    return sequelize.dialect.queryGenerator.selectQuery(
      'transactions',
      { where },
      db.transactions
    );
  }
  assert.match(await query('-10.000'), /-10000\.00/);
  assert.match(await query('-10.000,50'), /-10000\.50/);
  assert.match(await query('001', 'contains'), /%001%/);
});
