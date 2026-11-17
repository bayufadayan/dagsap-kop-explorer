// Migration 14/17 — transactions. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('transactions', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    report_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: { model: 'reports', key: 'id' },
      onUpdate: 'RESTRICT',
      onDelete: 'RESTRICT',
    },
    transaction_date: { type: DataTypes.DATEONLY, allowNull: false },
    period: { type: DataTypes.STRING(20), allowNull: false },
    record_type: {
      type: DataTypes.ENUM('transaction', 'opening_balance'),
      allowNull: false,
      defaultValue: 'transaction',
    },
    pic_name: { type: DataTypes.STRING(150), allowNull: true },
    department_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'departments', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    department_name_snapshot: { type: DataTypes.STRING(150), allowNull: true },
    account_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'accounts', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    account_code_snapshot: { type: DataTypes.STRING(40), allowNull: true },
    account_name_snapshot: { type: DataTypes.STRING(180), allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: false },
    reference_no: { type: DataTypes.STRING(120), allowNull: true },
    debit: { type: DataTypes.DECIMAL(18, 2), allowNull: false, defaultValue: '0.00' },
    credit: { type: DataTypes.DECIMAL(18, 2), allowNull: false, defaultValue: '0.00' },
    reported_balance: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    initial_fingerprint: { type: DataTypes.STRING(64), allowNull: false },
    current_fingerprint: { type: DataTypes.STRING(64), allowNull: false },
    revision_fingerprint: { type: DataTypes.STRING(64), allowNull: false },
    fingerprint_scheme: {
      type: DataTypes.SMALLINT.UNSIGNED,
      allowNull: false,
      defaultValue: 1,
    },
    version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
    origin_import_batch_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'import_batches', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    deleted_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
    updated_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.sequelize.query(
    "ALTER TABLE `transactions` ADD COLUMN `active_opening_report_id` CHAR(36) GENERATED ALWAYS AS (CASE WHEN `record_type` = 'opening_balance' AND `deleted_at` IS NULL THEN RTRIM(`report_id`) ELSE NULL END) STORED"
  );
  await queryInterface.addIndex('transactions', ['active_opening_report_id'], {
    name: 'uq_tx_active_opening_report',
    unique: true,
  });
  await queryInterface.addIndex(
    'transactions',
    ['report_id', 'period', 'transaction_date'],
    { name: 'idx_tx_report_period_date', unique: false }
  );
  await queryInterface.addIndex('transactions', ['report_id', 'deleted_at'], {
    name: 'idx_tx_report_deleted',
    unique: false,
  });
  await queryInterface.addIndex('transactions', ['account_id'], {
    name: 'idx_tx_account',
    unique: false,
  });
  await queryInterface.addIndex('transactions', ['department_id'], {
    name: 'idx_tx_department',
    unique: false,
  });
  await queryInterface.addIndex('transactions', ['reference_no'], {
    name: 'idx_tx_ref',
    unique: false,
  });
  await queryInterface.addIndex('transactions', ['current_fingerprint'], {
    name: 'idx_tx_exact',
    unique: false,
  });
  await queryInterface.addIndex('transactions', ['revision_fingerprint'], {
    name: 'idx_tx_revision',
    unique: false,
  });
  await queryInterface.addIndex('transactions', ['origin_import_batch_id'], {
    name: 'idx_tx_origin',
    unique: false,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('transactions');
}

module.exports = { up, down };
