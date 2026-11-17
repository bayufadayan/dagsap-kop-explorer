async function up(queryInterface) {
  const indexes = await queryInterface.showIndex('transactions');
  const indexNames = new Set(indexes.map((index) => index.name));
  if (indexNames.has('uq_tx_active_opening_report_kop'))
    await queryInterface.removeIndex('transactions', 'uq_tx_active_opening_report_kop');

  const columns = await queryInterface.describeTable('transactions');
  if (!columns.active_opening_file_key)
    await queryInterface.sequelize.query(
      "ALTER TABLE `transactions` ADD COLUMN `active_opening_file_key` CHAR(64) GENERATED ALWAYS AS (CASE WHEN `record_type` = 'opening_balance' AND `deleted_at` IS NULL THEN SHA2(CASE WHEN `origin_import_batch_id` IS NOT NULL THEN CONCAT('batch:', RTRIM(`origin_import_batch_id`)) ELSE CONCAT('legacy:', RTRIM(`report_id`), ':', COALESCE(`asal_kop`, '')) END, 256) ELSE NULL END) VIRTUAL"
    );

  const updatedIndexes = await queryInterface.showIndex('transactions');
  if (!updatedIndexes.some((index) => index.name === 'uq_tx_active_opening_file'))
    await queryInterface.addIndex('transactions', ['active_opening_file_key'], {
      name: 'uq_tx_active_opening_file',
      unique: true,
    });
}

async function down(queryInterface) {
  const [conflicts] = await queryInterface.sequelize.query(
    "SELECT report_id FROM transactions WHERE record_type = 'opening_balance' AND deleted_at IS NULL GROUP BY report_id, COALESCE(asal_kop, '') HAVING COUNT(*) > 1 LIMIT 1"
  );
  if (conflicts.length)
    throw new Error(
      'Rollback tidak dapat dilakukan: ada beberapa saldo awal untuk Asal KOP dan bulan yang sama.'
    );
  await queryInterface.removeIndex('transactions', 'uq_tx_active_opening_file');
  await queryInterface.removeColumn('transactions', 'active_opening_file_key');
  await queryInterface.addIndex(
    'transactions',
    ['active_opening_report_id', 'active_opening_asal_kop'],
    { name: 'uq_tx_active_opening_report_kop', unique: true }
  );
}

module.exports = { up, down };
