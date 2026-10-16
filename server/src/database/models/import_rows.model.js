// import_rows — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineImportRows(sequelize, DataTypes) {
  return sequelize.define(
    'import_rows',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      import_batch_id: { type: DataTypes.CHAR(36), allowNull: false },
      row_number: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      row_type: {
        type: DataTypes.ENUM('transaction', 'opening_balance', 'invalid'),
        allowNull: false,
      },
      raw_data: { type: DataTypes.JSON, allowNull: false },
      normalized_data: { type: DataTypes.JSON, allowNull: true },
      exact_fingerprint: { type: DataTypes.STRING(64), allowNull: true },
      revision_fingerprint: { type: DataTypes.STRING(64), allowNull: true },
      match_status: {
        type: DataTypes.ENUM(
          'new',
          'exact_duplicate',
          'historical_match',
          'period_candidate',
          'amount_candidate',
          'ambiguous',
          'invalid'
        ),
        allowNull: false,
      },
      match_details: { type: DataTypes.JSON, allowNull: true },
      matched_transaction_id: { type: DataTypes.CHAR(36), allowNull: true },
      transaction_id: { type: DataTypes.CHAR(36), allowNull: true },
      decision: {
        type: DataTypes.ENUM(
          'pending',
          'insert',
          'insert_as_new',
          'skip',
          'keep_database',
          'overwrite',
          'reject'
        ),
        allowNull: false,
        defaultValue: 'pending',
      },
      decided_by_session_id: { type: DataTypes.CHAR(36), allowNull: true },
      decided_at: { type: DataTypes.DATE(3), allowNull: true },
      validation_issues: { type: DataTypes.JSON, allowNull: true },
      rollback_state: {
        type: DataTypes.ENUM('not_applicable', 'pending', 'reverted', 'blocked'),
        allowNull: false,
        defaultValue: 'not_applicable',
      },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'import_rows', timestamps: false, underscored: true }
  );
}
