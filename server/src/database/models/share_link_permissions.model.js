// share_link_permissions — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineShareLinkPermissions(sequelize, DataTypes) {
  return sequelize.define(
    'share_link_permissions',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      share_link_id: { type: DataTypes.CHAR(36), allowNull: false },
      permission_id: { type: DataTypes.CHAR(36), allowNull: false },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'share_link_permissions', timestamps: false, underscored: true }
  );
}
