// user_permissions — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineUserPermissions(sequelize, DataTypes) {
  return sequelize.define(
    'user_permissions',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      user_id: { type: DataTypes.CHAR(36), allowNull: false },
      permission_id: { type: DataTypes.CHAR(36), allowNull: false },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'user_permissions', timestamps: false, underscored: true }
  );
}
