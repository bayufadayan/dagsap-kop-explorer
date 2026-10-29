// Migration 11/17 — access_sessions. Do not edit after applying in production.
async function up(queryInterface, DataTypes) {
  await queryInterface.createTable('access_sessions', {
    id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
    access_type: { type: DataTypes.ENUM('user', 'share'), allowNull: false },
    user_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    share_link_id: {
      type: DataTypes.CHAR(36),
      allowNull: true,
      references: { model: 'share_links', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    },
    session_token_hash: { type: DataTypes.STRING(64), allowNull: false },
    refresh_token_hash: { type: DataTypes.STRING(64), allowNull: true },
    expires_at: { type: DataTypes.DATE(3), allowNull: false },
    refresh_expires_at: { type: DataTypes.DATE(3), allowNull: true },
    last_seen_at: { type: DataTypes.DATE(3), allowNull: true },
    revoked_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
  });
  await queryInterface.addIndex('access_sessions', ['session_token_hash'], {
    name: 'uq_access_sessions_access_hash',
    unique: true,
  });
  await queryInterface.addIndex('access_sessions', ['refresh_token_hash'], {
    name: 'uq_access_sessions_refresh_hash',
    unique: true,
  });
  await queryInterface.addIndex('access_sessions', ['expires_at', 'revoked_at'], {
    name: 'idx_access_sessions_expires_revoked',
    unique: false,
  });
}

async function down(queryInterface) {
  await queryInterface.dropTable('access_sessions');
}

module.exports = { up, down };
