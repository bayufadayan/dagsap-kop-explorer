import { readdir } from 'node:fs/promises';

import { sequelize } from '../config/database.js';

try {
  await sequelize.authenticate();
  const folder = new URL('../database/migrations/', import.meta.url);
  const migrations = (await readdir(folder)).filter((name) =>
    /^\d{14}-create-.+\.(?:cjs|js)$/.test(name)
  );
  const expected = migrations.map((name) => {
    const table = name.replace(/^\d{14}-create-/, '').replace(/\.(?:cjs|js)$/, '');
    return table === 'departments' ? 'divisions' : table;
  });
  expected.push('department_masters');
  const tables = (await sequelize.getQueryInterface().showAllTables()).map(String);
  for (const table of expected) {
    if (!tables.includes(table)) throw new Error(`Tabel ${table} tidak ditemukan`);
    await sequelize.getQueryInterface().describeTable(table);
    const indexes = await sequelize.getQueryInterface().showIndex(table);
    if (!indexes.some((idx) => idx.primary))
      throw new Error(`Primary key ${table} tidak ditemukan`);
  }
  const [generated] = await sequelize.query(
    "SHOW COLUMNS FROM `transactions` LIKE 'active_opening_report_id'"
  );
  if (!generated.length) throw new Error('Generated constraint saldo awal tidak ada');
  const [originKey] = await sequelize.query(
    "SHOW COLUMNS FROM `transactions` LIKE 'active_opening_asal_kop'"
  );
  if (!originKey.length) throw new Error('Generated constraint Asal KOP tidak ada');
  const [checks] = await sequelize.query(
    "SELECT COUNT(*) AS count FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = DATABASE() AND CONSTRAINT_TYPE = 'FOREIGN KEY'"
  );
  console.log(
    `${expected.length} tabel domain siap. Foreign keys: ${checks[0].count}. Opening balance key tersedia.`
  );
} catch (error) {
  console.error('Verifikasi skema gagal:', error.message);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
