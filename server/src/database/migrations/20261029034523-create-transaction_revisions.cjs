// Migration 16/17 — transaction_revisions. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('transaction_revisions', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    transaction_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: { model: 'transactions', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    action: {
      type: DataTypes.ENUM(
        'create',
        'update',
        'overwrite',
        'soft_delete',
        'restore',
        'rollback'
      ),
      allowNull: false,
    },
    source: { type: DataTypes.ENUM('web', 'import', 'rollback'), allowNull: false },
    before_data: { type: DataTypes.JSON, allowNull: true },
    after_data: { type: DataTypes.JSON, allowNull: false },
    previous_fingerprint: { type: DataTypes.STRING(64), allowNull: true },
    new_fingerprint: { type: DataTypes.STRING(64), allowNull: false },
    import_row_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'import_rows', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    access_session_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: { model: 'access_sessions', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    actor_label_snapshot: { type: DataTypes.STRING(180), allowNull: false },
    compensates_revision_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'transaction_revisions', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    reason: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('transaction_revisions', ['transaction_id', 'version'], {
    name: 'uq_tx_revision_version',
    unique: true,
  });
  await queryInterface.addIndex('transaction_revisions', ['transaction_id', 'created_at'], {
    name: 'idx_tx_revision_timeline',
    unique: false,
  });
  await queryInterface.addIndex('transaction_revisions', ['import_row_id'], {
    name: 'idx_tx_revision_import_row',
    unique: false,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('transaction_revisions');
}

module.exports = { up, down };
