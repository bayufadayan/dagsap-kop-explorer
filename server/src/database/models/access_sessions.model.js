// access_sessions — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineAccessSessions(sequelize, DataTypes) {
  return sequelize.define(
    'access_sessions',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      access_type: { type: DataTypes.ENUM('user', 'share'), allowNull: false },
      user_id: { type: DataTypes.CHAR(36), allowNull: true },
      share_link_id: { type: DataTypes.CHAR(36), allowNull: true },
      session_token_hash: { type: DataTypes.STRING(64), allowNull: false },
      refresh_token_hash: { type: DataTypes.STRING(64), allowNull: true },
      expires_at: { type: DataTypes.DATE(3), allowNull: false },
      refresh_expires_at: { type: DataTypes.DATE(3), allowNull: true },
      last_seen_at: { type: DataTypes.DATE(3), allowNull: true },
      last_activity_at: { type: DataTypes.DATE(3), allowNull: true },
      revoked_at: { type: DataTypes.DATE(3), allowNull: true },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'access_sessions', timestamps: false, underscored: true }
  );
}
