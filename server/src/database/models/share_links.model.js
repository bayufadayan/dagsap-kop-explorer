// share_links — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineShareLinks(sequelize, DataTypes) {
  return sequelize.define(
    'share_links',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      token_hash: { type: DataTypes.STRING(64), allowNull: false },
      recipient_label: { type: DataTypes.STRING(160), allowNull: false },
      created_by_user_id: { type: DataTypes.CHAR(36), allowNull: false },
      saved_view_id: { type: DataTypes.CHAR(36), allowNull: true },
      scope_type: {
        type: DataTypes.ENUM('all', 'report'),
        allowNull: false,
        defaultValue: 'all',
      },
      scope_report_id: { type: DataTypes.CHAR(36), allowNull: true },
      expires_at: { type: DataTypes.DATE(3), allowNull: true },
      revoked_at: { type: DataTypes.DATE(3), allowNull: true },
      last_used_at: { type: DataTypes.DATE(3), allowNull: true },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
      updated_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'share_links', timestamps: false, underscored: true }
  );
}
