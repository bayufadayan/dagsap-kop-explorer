async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('depo_cabang_masters', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    name: { type: DataTypes.STRING(150), allowNull: false },
    normalized_name: { type: DataTypes.STRING(150), allowNull: false },
    aliases: { type: DataTypes.JSON, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
    updated_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('depo_cabang_masters', ['normalized_name'], {
    name: 'uq_depo_cabang_master_name',
    unique: true,
  });
  await queryInterface.sequelize.query(
    "ALTER TABLE `master_revisions` MODIFY `entity_type` ENUM('account','department','pic_mapping','depo_cabang') NOT NULL"
  );
  await queryInterface.addColumn('import_batches', 'asal_kop', {
    type: DataTypes.STRING(150),
    allowNull: true,
  });
  await queryInterface.addColumn('transactions', 'asal_kop', {
    type: DataTypes.STRING(150),
    allowNull: true,
  });
  await queryInterface.removeIndex('transactions', 'uq_tx_active_opening_report');
  await queryInterface.sequelize.query(
    "ALTER TABLE `transactions` ADD COLUMN `active_opening_asal_kop` VARCHAR(150) GENERATED ALWAYS AS (CASE WHEN `record_type` = 'opening_balance' AND `deleted_at` IS NULL THEN COALESCE(`asal_kop`, '') ELSE NULL END) STORED"
  );
  await queryInterface.addIndex(
    'transactions',
    ['active_opening_report_id', 'active_opening_asal_kop'],
    { name: 'uq_tx_active_opening_report_kop', unique: true }
  );
}

async function down(queryInterface) {
  const [conflicts] = await queryInterface.sequelize.query(
    "SELECT report_id FROM transactions WHERE record_type = 'opening_balance' AND deleted_at IS NULL GROUP BY report_id HAVING COUNT(*) > 1 LIMIT 1"
  );
  const [revisions] = await queryInterface.sequelize.query(
    "SELECT id FROM master_revisions WHERE entity_type = 'depo_cabang' LIMIT 1"
  );
  const [origins] = await queryInterface.sequelize.query(
    'SELECT id FROM transactions WHERE asal_kop IS NOT NULL UNION ALL SELECT id FROM import_batches WHERE asal_kop IS NOT NULL LIMIT 1'
  );
  const [branches] = await queryInterface.sequelize.query(
    'SELECT id FROM depo_cabang_masters LIMIT 1'
  );
  if (conflicts.length || revisions.length || origins.length || branches.length)
    throw new Error(
      'Rollback tidak dapat dilakukan karena data Asal KOP atau master Depo/Cabang sudah digunakan.'
    );
  await queryInterface.removeIndex('transactions', 'uq_tx_active_opening_report_kop');
  await queryInterface.removeColumn('transactions', 'active_opening_asal_kop');
  await queryInterface.addIndex('transactions', ['active_opening_report_id'], {
    name: 'uq_tx_active_opening_report',
    unique: true,
  });
  await queryInterface.removeColumn('transactions', 'asal_kop');
  await queryInterface.removeColumn('import_batches', 'asal_kop');
  await queryInterface.sequelize.query(
    "ALTER TABLE `master_revisions` MODIFY `entity_type` ENUM('account','department','pic_mapping') NOT NULL"
  );
  await queryInterface.dropTable('depo_cabang_masters');
}

module.exports = { up, down };
