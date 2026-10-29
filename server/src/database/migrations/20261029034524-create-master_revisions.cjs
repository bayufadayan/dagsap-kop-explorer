// Migration 17/17 — master_revisions. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('master_revisions', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    entity_type: {
      type: DataTypes.ENUM('account', 'department', 'pic_mapping'),
      allowNull: false,
    },
    entity_id: { type: DataTypes.CHAR(36), allowNull: false },
    version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    action: {
      type: DataTypes.ENUM('create', 'update', 'deactivate', 'restore', 'rollback'),
      allowNull: false,
    },
    source: { type: DataTypes.ENUM('web', 'import', 'rollback'), allowNull: false },
    before_data: { type: DataTypes.JSON, allowNull: true },
    after_data: { type: DataTypes.JSON, allowNull: false },
    import_batch_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'import_batches', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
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
      references: { model: 'master_revisions', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    reason: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex(
    'master_revisions',
    ['entity_type', 'entity_id', 'version'],
    { name: 'uq_master_revision_version', unique: true }
  );
  await queryInterface.addIndex('master_revisions', ['import_batch_id'], {
    name: 'idx_master_revisions_batch',
    unique: false,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('master_revisions');
}

module.exports = { up, down };
