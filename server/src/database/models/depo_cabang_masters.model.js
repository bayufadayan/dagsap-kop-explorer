export default function defineDepoCabangMasters(sequelize, DataTypes) {
  return sequelize.define(
    'depo_cabang_masters',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      name: { type: DataTypes.STRING(150), allowNull: false },
      normalized_name: { type: DataTypes.STRING(150), allowNull: false },
      aliases: { type: DataTypes.JSON, allowNull: true },
      fina_department_code: { type: DataTypes.STRING(150), allowNull: true },
      fina_parent_department_code: { type: DataTypes.STRING(150), allowNull: true },
      parent_department_name: { type: DataTypes.STRING(150), allowNull: true },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
      updated_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'department_masters', timestamps: false, underscored: true }
  );
}
