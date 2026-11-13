export default function defineKopOriginMasters(sequelize, DataTypes) {
  return sequelize.define(
    'kop_origin_masters',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      name: { type: DataTypes.STRING(150), allowNull: false },
      normalized_name: { type: DataTypes.STRING(150), allowNull: false },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
      updated_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'kop_origin_masters', timestamps: false, underscored: true }
  );
}
