// Migration 15/17 — import_rows. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('import_rows', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    import_batch_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: { model: 'import_batches', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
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
    matched_transaction_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'transactions', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    transaction_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'transactions', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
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
    decided_by_session_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'access_sessions', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    decided_at: { type: DataTypes.DATE(3), allowNull: true },
    validation_issues: { type: DataTypes.JSON, allowNull: true },
    rollback_state: {
      type: DataTypes.ENUM('not_applicable', 'pending', 'reverted', 'blocked'),
      allowNull: false,
      defaultValue: 'not_applicable',
    },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('import_rows', ['import_batch_id', 'row_number'], {
    name: 'uq_import_row_position',
    unique: true,
  });
  await queryInterface.addIndex('import_rows', ['transaction_id'], {
    name: 'idx_import_rows_tx',
    unique: false,
  });
  await queryInterface.addIndex('import_rows', ['exact_fingerprint'], {
    name: 'idx_import_rows_hash',
    unique: false,
  });
  await queryInterface.addIndex('import_rows', ['match_status'], {
    name: 'idx_import_rows_match',
    unique: false,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('import_rows');
}

module.exports = { up, down };
