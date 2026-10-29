import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Sequelize } from 'sequelize';

const mapping = JSON.parse(
  await readFile(new URL('../database/legacy-migrations.json', import.meta.url), 'utf8')
);

export async function adoptMigrationHistory(sequelize) {
  const tables = (await sequelize.getQueryInterface().showAllTables()).map(String);
  if (!tables.includes('SequelizeMeta')) {
    throw new Error('SequelizeMeta tidak ada. Untuk database kosong, gunakan db:migrate.');
  }

  return sequelize.transaction(async (transaction) => {
    const [rows] = await sequelize.query('SELECT `name` FROM `SequelizeMeta` FOR UPDATE', {
      transaction,
    });
    const applied = new Set(rows.map((row) => row.name));
    for (const name of applied) {
      if (/^\d{2}-create-/.test(name) && !Object.hasOwn(mapping, name)) {
        throw new Error(`Migration lama tidak dikenal: ${name}`);
      }
    }

    let missing = false;
    const changes = [];
    for (const [oldName, newName] of Object.entries(mapping)) {
      if (applied.has(oldName) && applied.has(newName)) {
        throw new Error(`Riwayat ganda untuk ${oldName}. Periksa sebelum melanjutkan.`);
      }
      const recorded = applied.has(oldName) || applied.has(newName);
      const table = oldName.replace(/^\d{2}-create-/, '').replace(/\.js$/, '');
      if (recorded && missing) throw new Error('Urutan riwayat migration tidak lengkap.');
      if (recorded !== tables.includes(table)) {
        throw new Error(`Tabel ${table} tidak sesuai riwayat; periksa migration parsial.`);
      }
      if (!recorded) missing = true;
      if (applied.has(oldName)) changes.push([newName, oldName]);
    }

    for (const replacements of changes) {
      await sequelize.query('UPDATE `SequelizeMeta` SET `name` = ? WHERE `name` = ?', {
        replacements,
        transaction,
      });
    }
    return changes.length;
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const require = createRequire(import.meta.url);
  const config = require('../config/sequelize-cli.cjs');
  const sequelize = new Sequelize(config[process.env.NODE_ENV || 'development']);
  try {
    const count = await adoptMigrationHistory(sequelize);
    console.log(`${count} nama migration disesuaikan. Tidak ada tabel bisnis diubah.`);
  } catch (error) {
    console.error('Adopsi riwayat gagal:', error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}
