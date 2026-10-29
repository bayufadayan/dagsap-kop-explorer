// Migration 12/17 — access_audit_logs. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('access_audit_logs', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    event_type: { type: DataTypes.STRING(60), allowNull: false },
    share_link_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'share_links', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    target_user_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    performed_by_user_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    access_session_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'access_sessions', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    actor_label_snapshot: { type: DataTypes.STRING(180), allowNull: false },
    before_data: { type: DataTypes.JSON, allowNull: true },
    after_data: { type: DataTypes.JSON, allowNull: true },
    reason: { type: DataTypes.TEXT, allowNull: true },
    request_id: { type: DataTypes.STRING(100), allowNull: true },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('access_audit_logs', ['share_link_id', 'created_at'], {
    name: 'idx_access_audit_share_created',
    unique: false,
  });
  await queryInterface.addIndex('access_audit_logs', ['target_user_id', 'created_at'], {
    name: 'idx_access_audit_user_created',
    unique: false,
  });
  await queryInterface.addIndex('access_audit_logs', ['access_session_id'], {
    name: 'idx_access_audit_session',
    unique: false,
  });
  await queryInterface.addIndex('access_audit_logs', ['event_type', 'created_at'], {
    name: 'idx_access_audit_event_created',
    unique: false,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('access_audit_logs');
}

module.exports = { up, down };
