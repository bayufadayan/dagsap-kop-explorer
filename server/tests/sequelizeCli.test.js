import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { Sequelize } from 'sequelize';

const require = createRequire(import.meta.url);
const cliRequire = createRequire(require.resolve('sequelize-cli/package.json'));
const Umzug = cliRequire('umzug');
const folder = new URL('../src/database/migrations/', import.meta.url);

test('CLI config resolves server paths and reads database-only environment', () => {
  const rc = require('../.sequelizerc');
  assert.equal(rc['migrations-path'], fileURLToPath(folder).replace(/[\\/]$/, ''));
  const child = spawnSync(
    process.execPath,
    [
      '-e',
      'const assert = require("node:assert/strict"); const config = require(process.argv[1]); for (const value of Object.values(config)) { assert.equal(value.database, "cli_config_test"); assert.equal(value.port, 3307); assert.equal(value.migrationStorageTableName, "SequelizeMeta"); }',
      rc.config,
    ],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        DATABASE_NAME: 'cli_config_test',
        DATABASE_HOST: '127.0.0.1',
        DATABASE_PORT: '3307',
        DATABASE_USER: 'test',
        DATABASE_PASSWORD: '',
        CLIENT_ORIGIN: 'not-an-app-origin',
      },
    }
  );
  assert.equal(child.status, 0, child.stderr);
});

test('timestamp mapping preserves legacy dependency order and uses explicit CommonJS files', async () => {
  const mapping = JSON.parse(
    await readFile(
      new URL('../src/database/legacy-migrations.json', import.meta.url),
      'utf8'
    )
  );
  const files = Object.values(mapping);
  assert.equal(files.length, 17);
  assert.deepEqual(files, [...files].sort());
  assert.equal(new Set(files).size, 17);
  const actual = (await readdir(folder)).filter((name) => name.endsWith('.cjs')).sort();
  assert.deepEqual(actual.slice(0, files.length), files);
  assert(actual.slice(files.length).every((name) => name > files.at(-1)));
  assert(files.every((name) => /^\d{14}-create-.+\.cjs$/.test(name)));
});

test('Sequelize CLI migration loader runs all up/down functions in dependency order', async () => {
  const tables = new Map();
  const indexes = new Map();
  const dropped = [];
  const queryInterface = {
    async createTable(name, columns) {
      assert(!tables.has(name));
      for (const column of Object.values(columns)) {
        if (column.references)
          assert(column.references.model === name || tables.has(column.references.model));
      }
      tables.set(name, columns);
    },
    async addIndex(name, _fields, options) {
      assert(tables.has(name));
      if (options?.name) indexes.set(`${name}:${options.name}`, { name: options.name, unique: Boolean(options.unique) });
    },
    async addColumn(name, column, definition) { tables.get(name)[column] = definition; },
    async removeColumn(name, column) { delete tables.get(name)[column]; },
    async removeIndex(name, index) { indexes.delete(`${name}:${index}`); },
    async showIndex(name) { return [...indexes.entries()].filter(([key]) => key.startsWith(`${name}:`)).map(([, index]) => index); },
    async describeTable(name) { return tables.get(name); },
    async bulkInsert() {},
    sequelize: {
      async query(sql) {
        if (sql.startsWith('RENAME TABLE')) {
          const renames = [...sql.matchAll(/`([^`]+)` TO `([^`]+)`/g)];
          for (const [, from, to] of renames) {
            assert(tables.has(from));
            tables.set(to, tables.get(from));
            tables.delete(from);
            for (const columns of tables.values()) {
              for (const column of Object.values(columns)) {
                if (column.references?.model === from) column.references.model = to;
              }
            }
          }
        }
        return [[], {}];
      },
    },
    async dropTable(name) {
      for (const [other, columns] of tables) {
        if (other !== name)
          assert(
            !Object.values(columns).some((column) => column.references?.model === name)
          );
      }
      assert(tables.delete(name));
      dropped.push(name);
    },
  };
  const executed = new Set();
  const migrator = new Umzug({
    storage: {
      async executed() {
        return [...executed];
      },
      async logMigration(name) {
        executed.add(name);
      },
      async unlogMigration(name) {
        executed.delete(name);
      },
    },
    logging: false,
    migrations: {
      path: fileURLToPath(folder),
      pattern: /^\d{14}-.*\.(cjs|js)$/,
      params: [queryInterface, Sequelize],
    },
  });
  const migrationCount = (await readdir(folder)).filter((name) => /^\d{14}-.*\.cjs$/.test(name)).length;
  assert.equal((await migrator.pending()).length, migrationCount);
  await migrator.up();
  assert.equal(tables.size, 20);
  assert(tables.has('divisions'));
  assert(tables.has('department_masters'));
  assert.equal((await migrator.pending()).length, 0);
  await migrator.down();
  assert.deepEqual(dropped, ['kasbons']);
  assert(!tables.has('kasbons'));
  await migrator.down();
  assert(!tables.get('access_sessions').last_activity_at);
  await migrator.down();
  assert(tables.has('divisions'));
  assert(!tables.get('department_masters').fina_department_code);
  await migrator.down();
  assert(!tables.get('accounts').type);
  await migrator.down();
  assert(!tables.get('transactions').ledger_position);
  await migrator.down();
  assert(!tables.get('transactions').ledger_sequence);
  await migrator.down();
  assert(tables.has('departments'));
  assert(tables.has('depo_cabang_masters'));
  await migrator.down({ to: 0 });
  assert.equal(dropped.length, 20);
  assert.equal(tables.size, 0);
  assert.equal((await migrator.executed()).length, 0);
});
