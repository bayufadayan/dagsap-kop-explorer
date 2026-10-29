// Migration 09/17 — share_links. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('share_links', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    token_hash: { type: DataTypes.STRING(64), allowNull: false },
    recipient_label: { type: DataTypes.STRING(160), allowNull: false },
    created_by_user_id: {
      type: DataTypes.CHAR(36),
      allowNull: false,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    saved_view_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'saved_views', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    scope_type: {
      type: DataTypes.ENUM('all', 'report'),
      allowNull: false,
      defaultValue: 'all',
    },
    scope_report_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'reports', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    expires_at: { type: DataTypes.DATE(3), allowNull: true },
    revoked_at: { type: DataTypes.DATE(3), allowNull: true },
    last_used_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
    updated_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('share_links', ['token_hash'], {
    name: 'uq_share_links_token_hash',
    unique: true,
  });
  await queryInterface.addIndex('share_links', ['created_by_user_id', 'revoked_at'], {
    name: 'idx_share_links_creator_revoked',
    unique: false,
  });
  await queryInterface.addIndex('share_links', ['saved_view_id'], {
    name: 'idx_share_links_view',
    unique: false,
  });
  await queryInterface.addIndex('share_links', ['scope_report_id'], {
    name: 'idx_share_links_scope_report',
    unique: false,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('share_links');
}

module.exports = { up, down };
