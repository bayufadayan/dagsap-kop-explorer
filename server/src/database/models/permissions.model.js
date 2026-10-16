// permissions — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function definePermissions(sequelize, DataTypes) {
  return sequelize.define(
    'permissions',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      code: { type: DataTypes.STRING(100), allowNull: false },
      name: { type: DataTypes.STRING(120), allowNull: false },
      description: { type: DataTypes.STRING(255), allowNull: true },
      can_assign_to_share: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'permissions', timestamps: false, underscored: true }
  );
}
