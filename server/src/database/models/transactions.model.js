// transactions — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineTransactions(sequelize, DataTypes) {
  return sequelize.define(
    'transactions',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      ledger_sequence: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, autoIncrement: true },
      ledger_position: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      report_id: { type: DataTypes.CHAR(36), allowNull: false },
      transaction_date: { type: DataTypes.DATEONLY, allowNull: false },
      period: { type: DataTypes.STRING(20), allowNull: false },
      record_type: {
        type: DataTypes.ENUM('transaction', 'opening_balance'),
        allowNull: false,
        defaultValue: 'transaction',
      },
      pic_name: { type: DataTypes.STRING(150), allowNull: true },
      department_id: { type: DataTypes.CHAR(36), allowNull: true },
      department_name_snapshot: { type: DataTypes.STRING(150), allowNull: true },
      account_id: { type: DataTypes.CHAR(36), allowNull: true },
      account_code_snapshot: { type: DataTypes.STRING(40), allowNull: true },
      account_name_snapshot: { type: DataTypes.STRING(180), allowNull: true },
      description: { type: DataTypes.TEXT, allowNull: false },
      reference_no: { type: DataTypes.STRING(120), allowNull: true },
      depo_cabang: { type: DataTypes.STRING(150), allowNull: true },
      asal_kop: { type: DataTypes.STRING(150), allowNull: true },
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
      origin_import_batch_id: { type: DataTypes.CHAR(36), allowNull: true },
      deleted_at: { type: DataTypes.DATE(3), allowNull: true },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
      updated_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'transactions', timestamps: false, underscored: true }
  );
}
