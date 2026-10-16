// departments — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineDepartments(sequelize, DataTypes) {
  return sequelize.define(
    'departments',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      name: { type: DataTypes.STRING(150), allowNull: false },
      normalized_name: { type: DataTypes.STRING(150), allowNull: false },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
      updated_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'departments', timestamps: false, underscored: true }
  );
}
