const keyExpression = (row) =>
  `CASE WHEN ${row}record_type = 'opening_balance' AND ${row}deleted_at IS NULL THEN SHA2(CASE WHEN ${row}origin_import_batch_id IS NOT NULL THEN CONCAT('batch:', RTRIM(${row}origin_import_batch_id)) ELSE CONCAT('legacy:', RTRIM(${row}report_id), ':', COALESCE(${row}asal_kop, '')) END, 256) ELSE NULL END`;

async function up(queryInterface) {
  const columns = await queryInterface.describeTable('transactions');
  const indexes = await queryInterface.showIndex('transactions');
  if (columns.active_opening_file_key) {
    throw new Error('Kolom active_opening_file_key sudah ada; periksa struktur dan riwayat migration sebelum melanjutkan.');
  }
  if (!indexes.some((index) => index.name === 'uq_tx_active_opening_report_kop' && index.unique)) {
    throw new Error('Indeks saldo awal sebelumnya tidak ditemukan; periksa struktur sebelum melanjutkan.');
  }
  const [triggers] = await queryInterface.sequelize.query(
    "SELECT TRIGGER_NAME FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = DATABASE() AND EVENT_OBJECT_TABLE = 'transactions' AND EVENT_MANIPULATION IN ('INSERT', 'UPDATE')"
  );
  if (triggers.length || indexes.some((index) => index.name === 'uq_tx_active_opening_file')) {
    throw new Error('Trigger atau indeks saldo awal sudah ada; periksa struktur sebelum melanjutkan.');
  }
  const [duplicates] = await queryInterface.sequelize.query(
    `SELECT ${keyExpression('')} AS opening_key FROM transactions WHERE record_type = 'opening_balance' AND deleted_at IS NULL GROUP BY opening_key HAVING COUNT(*) > 1 LIMIT 1`
  );
  if (duplicates.length) throw new Error('Saldo awal ganda ditemukan; periksa data sebelum migration.');

  await queryInterface.sequelize.query('ALTER TABLE `transactions` ADD COLUMN `active_opening_file_key` CHAR(64) DEFAULT NULL');
  for (const event of ['INSERT', 'UPDATE']) {
    await queryInterface.sequelize.query(
      `CREATE TRIGGER transactions_opening_key_before_${event.toLowerCase()} BEFORE ${event} ON transactions FOR EACH ROW SET NEW.active_opening_file_key = ${keyExpression('NEW.')}`
    );
  }
  await queryInterface.sequelize.query(
    `UPDATE transactions SET active_opening_file_key = ${keyExpression('')}`
  );
  await queryInterface.addIndex('transactions', ['active_opening_file_key'], {
    name: 'uq_tx_active_opening_file',
    unique: true,
  });
  if (indexes.some((index) => index.name === 'uq_tx_active_opening_report_kop'))
    await queryInterface.removeIndex('transactions', 'uq_tx_active_opening_report_kop');
}

async function down(queryInterface) {
  const [conflicts] = await queryInterface.sequelize.query(
    "SELECT report_id FROM transactions WHERE record_type = 'opening_balance' AND deleted_at IS NULL GROUP BY report_id, COALESCE(asal_kop, '') HAVING COUNT(*) > 1 LIMIT 1"
  );
  if (conflicts.length)
    throw new Error('Rollback tidak dapat dilakukan: ada beberapa saldo awal untuk Asal KOP dan bulan yang sama.');
  await queryInterface.addIndex('transactions', ['active_opening_report_id', 'active_opening_asal_kop'], {
    name: 'uq_tx_active_opening_report_kop',
    unique: true,
  });
  await queryInterface.sequelize.query('DROP TRIGGER IF EXISTS transactions_opening_key_before_insert');
  await queryInterface.sequelize.query('DROP TRIGGER IF EXISTS transactions_opening_key_before_update');
  await queryInterface.removeIndex('transactions', 'uq_tx_active_opening_file');
  await queryInterface.removeColumn('transactions', 'active_opening_file_key');
}

module.exports = { up, down };
