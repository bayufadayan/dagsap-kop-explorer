import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';

import { DataTypes } from 'sequelize';

import { sequelize } from '../config/database.js';

const folder = fileURLToPath(new URL('../database/migrations/', import.meta.url));
try {
  await sequelize.authenticate();
  const qi = sequelize.getQueryInterface();
  // Operational migration metadata, not an application/business table.
  await qi
    .createTable('SequelizeMeta', {
      name: { type: DataTypes.STRING(255), primaryKey: true, allowNull: false },
    })
    .catch(async (error) => {
      const names = (await qi.showAllTables())
        .map(String)
        .map((value) => value.toLowerCase());
      if (!names.includes('sequelizemeta')) throw error;
    });
  const [rows] = await sequelize.query('SELECT `name` FROM `SequelizeMeta`');
  const applied = new Set(rows.map((row) => row.name));
  const migrations = (await readdir(folder))
    .filter((name) => /^\d\d-create-.+\.js$/.test(name))
    .sort();
  for (const name of migrations) {
    if (applied.has(name)) continue;
    const migration = await import(pathToFileURL(path.join(folder, name)).href);
    // MySQL DDL auto-commits. Never assume DDL rollback; use a disposable DB to test.
    await migration.up(qi, DataTypes);
    await sequelize.query('INSERT INTO `SequelizeMeta` (`name`) VALUES (?)', {
      replacements: [name],
    });
    console.log(`Migrated ${name}`);
  }
  console.log(`Schema siap (${migrations.length} migrations).`);
} catch (error) {
  console.error('Migration gagal. Periksa database/migration terakhir:', error.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
