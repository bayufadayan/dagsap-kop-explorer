// pic_mappings — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function definePicMappings(sequelize, DataTypes) {
  return sequelize.define(
    'pic_mappings',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      name: { type: DataTypes.STRING(150), allowNull: false },
      normalized_name: { type: DataTypes.STRING(150), allowNull: false },
      department_id: { type: DataTypes.CHAR(36), allowNull: false },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
      updated_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'pic_mappings', timestamps: false, underscored: true }
  );
}
