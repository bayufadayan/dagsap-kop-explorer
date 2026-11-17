import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import test from 'node:test';

const folder = new URL('../src/database/migrations/', import.meta.url);
const fakeTypes = new Proxy(
  {},
  {
    get: (target, key) => {
      const type = (...args) => ({ name: String(key), args });
      type.UNSIGNED = { name: `${String(key)} UNSIGNED` };
      return type;
    },
  }
);

test('create migrations have unique tables, ordered FK targets, and reversible functions', async () => {
  const migrations = (await readdir(folder))
    .filter((name) => /^\d{14}-create-.*\.cjs$/.test(name))
    .sort();
  assert.equal(migrations.length, 18);
  const created = new Set();
  for (const name of migrations) {
    const { default: migration } = await import(
      new URL(`../src/database/migrations/${name}`, import.meta.url)
    );
    assert.equal(typeof migration.up, 'function');
    assert.equal(typeof migration.down, 'function');
    let createdTable = '';
    const qi = {
      createTable: async (table, columns) => {
        createdTable = table;
        assert(!created.has(table), `duplicate table: ${table}`);
        assert(columns.id?.primaryKey, `${table} missing primary key`);
        for (const field of Object.values(columns)) {
          if (field.references) {
            const target = field.references.model;
            assert(
              created.has(target) || target === table,
              `${table} references future ${target}`
            );
            assert.equal(field.onDelete, 'RESTRICT');
          }
        }
      },
      addIndex: async () => {},
      sequelize: { query: async () => [[], {}] },
      dropTable: async (table) => assert.equal(table, createdTable),
    };
    await migration.up(qi, fakeTypes);
    await migration.down(qi);
    assert(createdTable, `${name} didn't create a table`);
    created.add(createdTable);
  }
  assert(created.has('access_audit_logs'));
  assert(created.has('transaction_revisions'));
});

test('FK and opening balance uniqueness appear in migration SQL', async () => {
  const filename = (await readdir(folder)).find((name) =>
    /^\d{14}-create-transactions\.cjs$/.test(name)
  );
  const { default: migration } = await import(new URL(filename, folder));
  const sql = [];
  let columns;
  const qi = {
    createTable: async (table, attrs) => {
      columns = attrs;
    },
    sequelize: { query: async (statement) => { sql.push(statement); return [[], {}]; } },
    addIndex: async (table, keys, options) => {
      if (options.unique) sql.push(`unique ${keys.join(',')}`);
    },
  };
  await migration.up(qi, fakeTypes);
  assert.equal(columns.account_id.allowNull, true);
  assert(!sql.some((text) => text.includes('chk_tx_account_required')));
  assert(sql.some((text) => text.includes('GENERATED ALWAYS')));
  assert(sql.some((text) => text.includes('unique active_opening_report_id')));
});

// MySQL disallows CHECK constraints on columns also involved in FK referential actions.
// Foreign-key requirements are validated at the service layer.
test('migration CHECK constraints do not reference foreign-key columns', async () => {
  const migrations = (await readdir(folder))
    .filter((name) => /^\d{14}-create-.*\.cjs$/.test(name))
    .sort();
  for (const name of migrations) {
    const { default: migration } = await import(
      new URL(`../src/database/migrations/${name}`, import.meta.url)
    );
    let foreignKeys = [];
    const sql = [];
    const qi = {
      createTable: async (table, columns) => {
        foreignKeys = Object.entries(columns)
          .filter(([, field]) => field.references && (field.onDelete || field.onUpdate))
          .map(([key]) => key);
      },
      sequelize: { query: async (statement) => { sql.push(statement); return [[], {}]; } },
      addIndex: async () => {},
    };
    await migration.up(qi, fakeTypes);
    for (const statement of sql.filter((query) => /ADD CONSTRAINT.*CHECK/i.test(query))) {
      for (const column of foreignKeys) {
        assert(
          !statement.includes(`\`${column}\``),
          `${name}: CHECK references FK column ${column}`
        );
      }
    }
  }
});
